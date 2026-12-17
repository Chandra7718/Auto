// Runs the extension's real autofill.js on each test page in headless Chrome and checks what it filled.
//
//   node tests/extension-autofill/run-autofill-tests.js [part of a page name] [--report]
//
// --report prints what each fill reported: filled, left for Claude, already filled, tidied. (The words of the
// report panel come from bridge.js, which these tests don't load; they check what the fill hands it.)
//
// Every page in pages/ is a made-up application form (nothing copied from a real site or a real person) that
// copies the way one site builds its fields. Each page ends with a <script type="application/json" id="expected">
// block saying what the fill should leave in each field; see README.md in tests/ for the format. The profile is
// tests/made-up-profile.json, plus any "profile" changes a page asks for.
//
// No packages: Node 22 or later (for its built-in WebSocket) and Chrome, Chromium or Edge. Set CHROME_PATH to
// use a browser that isn't found on its own, and AUTOFILL_JS to test another copy of autofill.js.
'use strict';
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const PAGES = path.join(__dirname, 'pages');
// AUTOFILL_JS: another copy of autofill.js to test (an older one, to see what a change fixed or broke).
const AUTOFILL = fs.readFileSync(process.env.AUTOFILL_JS || path.join(ROOT, 'autointernship', 'autofill.js'), 'utf8');
const PROFILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'made-up-profile.json'), 'utf8'));
const showReport = process.argv.includes('--report');
const only = process.argv.slice(2).find((a) => !a.startsWith('--')) || '';

function findBrowser() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const local = process.env.LOCALAPPDATA || '';
  const candidates = {
    win32: ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(local, 'Google\\Chrome\\Application\\chrome.exe'), 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
  }[process.platform] || [];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const r = spawnSync('which', [name], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  throw new Error('No Chrome, Chromium or Edge found: set CHROME_PATH.');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A small Chrome DevTools Protocol client: commands by id, events by session.
class Browser {
  async start() {
    this.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'autofill-tests-'));
    const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${this.dir}`, '--no-first-run',
      '--no-default-browser-check', '--disable-gpu', '--window-size=1280,2000', 'about:blank'];
    // GitHub's Linux runners don't allow Chrome's sandbox.
    if (process.platform === 'linux') args.unshift('--no-sandbox');
    // Chrome's own messages are kept, to say why it quit if it does.
    let said = '';
    let quit = null;
    this.proc = spawn(findBrowser(), args, { stdio: ['ignore', 'ignore', 'pipe'] });
    this.proc.stderr.on('data', (d) => { said = (said + d).slice(-3000); });
    this.proc.on('exit', (code, signal) => { quit = signal || `exit code ${code}`; });
    // Chrome writes its port to this file once it's ready. A cold start on GitHub's runners once took more than 10
    // seconds (the wait was 10 then), so it gets a minute.
    const portFile = path.join(this.dir, 'DevToolsActivePort');
    const ready = () => fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').trim().split('\n').length === 2;
    for (let waited = 0; !ready(); waited += 100) {
      if (quit) throw new Error(`Chrome quit before it was ready (${quit}):\n${said.trim()}`);
      if (waited >= 60000) throw new Error(`Chrome wasn't ready after 60 seconds:\n${said.trim()}`);
      await sleep(100);
    }
    const [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split('\n');
    this.ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
    await new Promise((resolve, reject) => { this.ws.onopen = resolve; this.ws.onerror = reject; });
    this.next = 0; this.pending = new Map(); this.waiters = [];
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pending.has(m.id)) {
        const p = this.pending.get(m.id); this.pending.delete(m.id);
        if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
      } else if (m.method) {
        this.waiters = this.waiters.filter((w) => !(w.method === m.method && w.sessionId === m.sessionId && (w.resolve(m.params), true)));
      }
    };
  }

  send(method, params = {}, sessionId) {
    const id = ++this.next;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  event(method, sessionId, ms) {
    return new Promise((resolve, reject) => {
      const w = { method, sessionId, resolve };
      this.waiters.push(w);
      setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); reject(new Error(`no ${method} in ${ms} ms`)); }, ms);
    });
  }

  async evaluate(sessionId, expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  }

  async stop() {
    try { await this.send('Browser.close'); } catch (_) { /* already gone */ }
    await sleep(300);
    try { this.proc.kill(); } catch (_) { /* already gone */ }
    try { fs.rmSync(this.dir, { recursive: true, force: true }); } catch (_) { /* Windows may still hold a file */ }
  }
}

// Runs in the page after the fill: compares each field with what the page expects. Kept as a string so it runs
// in the page, where the fields are.
const CHECK = `(expected, stats) => {
  const fails = [];
  const read = (key) => {
    const [kind, sel] = /^(radio|checked|text|pressed):/.test(key) ? [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)] : ['value', key];
    if (kind === 'radio') { const r = document.querySelector('input[type=radio][name="' + sel + '"]:checked'); return r ? r.value : ''; }
    const el = document.querySelector(sel);
    if (!el) return '(no element ' + sel + ')';
    if (kind === 'checked') return el.checked;
    if (kind === 'pressed') return el.getAttribute('aria-checked') === 'true';
    if (kind === 'text') return el.textContent.replace(/\\s+/g, ' ').trim();
    if (el.tagName === 'SELECT') { const o = el.options[el.selectedIndex]; return o ? o.text.trim() : ''; }
    return el.value;
  };
  for (const [key, want] of Object.entries(expected.values || {})) {
    const got = read(key);
    if (got !== want) fails.push(key + ': expected ' + JSON.stringify(want) + ', got ' + JSON.stringify(got));
  }
  // The lists the report is made from (bridge.js words them).
  const left = stats.todo.map((t) => t.label + (t.note ? ' (' + t.note + ')' : ''));
  for (const l of expected.left || []) if (!left.some((x) => x.includes(l))) fails.push('not listed as left for Claude: ' + l);
  for (const l of expected.notLeft || []) if (left.some((x) => x.includes(l))) fails.push('listed as left, but should be filled or skipped: ' + l);
  const checks = [...stats.fields, ...stats.prefilled].filter((f) => f.profile).map((f) => f.label);
  for (const l of expected.check || []) if (!checks.some((x) => x.includes(l))) fails.push('no Check line for: ' + l);
  for (const [l, v] of Object.entries(expected.alreadyFilled || {})) {
    if (!stats.prefilled.some((f) => f.label.includes(l) && f.value === v)) fails.push('not reported as already filled: ' + l + ' = ' + v);
  }
  for (const l of expected.tidied || []) if (!stats.tidied.some((t) => t.label.includes(l))) fails.push('not reported as tidied: ' + l);
  // Every page: each Left line can find its field. The report's Left lines take you to the field autofill.js
  // tagged with the line's place in the list, so the tags run 0 to left - 1, each on a field still marked left
  // (fields inside open shadow roots count too).
  const roots = [document];
  const walk = (r) => { for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { roots.push(e.shadowRoot); walk(e.shadowRoot); } };
  walk(document);
  const tagged = roots.flatMap((r) => [...r.querySelectorAll('[data-autointernship-todo]')]);
  const nums = tagged.map((e) => Number(e.getAttribute('data-autointernship-todo'))).sort((a, b) => a - b).join(',');
  const want = stats.todo.map((_, i) => i).join(',');
  if (nums !== want) fails.push('Left lines and tagged fields differ: tags [' + nums + '], expected [' + want + ']');
  for (const e of tagged) if (e.getAttribute('data-autointernship') !== 'left') fails.push('a tagged field is not marked left: ' + (e.id || e.name || e.tagName));
  return { fails };
}`;

async function runPage(browser, file) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  try {
    await browser.send('Page.enable', {}, sessionId);
    const loaded = browser.event('Page.loadEventFired', sessionId, 15000);
    await browser.send('Page.navigate', { url: 'file://' + (file.startsWith('/') ? '' : '/') + file.replace(/\\/g, '/') }, sessionId);
    await loaded;
    const expected = await browser.evaluate(sessionId, `JSON.parse(document.getElementById('expected').textContent)`);
    const profile = { ...PROFILE, ...(expected.profile || {}) };
    // The extension reads the profile from chrome.storage; the page gets a stand-in holding the test profile.
    await browser.evaluate(sessionId, `window.chrome = { storage: { local: { get: async () => ({ profile: ${JSON.stringify(profile)} }) } } }; 0`);
    await browser.evaluate(sessionId, AUTOFILL + '\n;0');
    const stats = await browser.evaluate(sessionId, `__autointernship.fill({ skipResume: true })`);
    const { fails } = await browser.evaluate(sessionId, `(${CHECK})(${JSON.stringify(expected)}, ${JSON.stringify(stats)})`);
    return { stats, fails };
  } finally {
    await browser.send('Target.closeTarget', { targetId }).catch(() => {});
  }
}

(async () => {
  const pages = fs.readdirSync(PAGES).filter((f) => f.endsWith('.html') && f.includes(only)).sort();
  if (!pages.length) { console.error(`No test pages match "${only}".`); process.exit(1); }
  const browser = new Browser();
  let failed = 0;
  try {
    await browser.start();
    for (const name of pages) {
      let r;
      try { r = await runPage(browser, path.join(PAGES, name)); } catch (e) { r = { fails: [`the page didn't run: ${e.message}`], stats: null }; }
      const counts = r.stats ? ` (filled ${r.stats.filled}, left ${r.stats.left})` : '';
      if (r.fails.length) {
        failed++;
        console.log(`FAIL ${name}${counts}`);
        for (const f of r.fails) console.log(`     ${f}`);
      } else {
        console.log(`ok   ${name}${counts}`);
      }
      if (showReport && r.stats) {
        const s = r.stats;
        for (const f of s.fields) console.log(`     | filled: ${f.label} = ${f.value}${f.profile ? ` (Check: profile says ${f.profile})` : ''}`);
        for (const f of s.prefilled) console.log(`     | already filled: ${f.label} = ${f.value}${f.profile ? ` (Check: profile says ${f.profile})` : ''}`);
        for (const t of s.tidied) console.log(`     | tidied: ${t.label}`);
        for (const t of s.todo) console.log(`     | left: ${t.label}${t.required ? '*' : ''} (${t.note || t.kind})`);
      }
    }
  } finally {
    await browser.stop();
  }
  console.log(failed ? `\n${failed} of ${pages.length} pages failed.` : `\nAll ${pages.length} pages passed.`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
