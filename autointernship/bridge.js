/* Fill button
   Claude in Chrome can't press AutoInternship's shortcut, open its popup or run JavaScript on a page,
   but it can click and read. So on application pages this adds a small "Fill with AutoInternship" button.
   Clicking it fills the page, and a panel beside it lists what was filled, what was already filled and
   what's left. You read the panel; Claude reads the same report from the page text (a hidden copy at the
   top of the form), and works through what's left instead of the whole form, which saves time and tokens.

   Only real clicks count: yours, or Claude's, which reach Chrome as real mouse input. A page's own scripts
   can't fake one (event.isTrusted is false for script clicks), so a page can't start a fill by itself.

   Runs on the application sites listed in manifest.json. The button appears only in frames that have a
   form, and only while "Show the Fill button on application pages" is on (the default). On multi-step
   forms (Workday's "Save and Continue"), click it again on each step. It never attaches your stored
   resume, because Claude attaches one tailored to each job; the popup and shortcut still do. */
(() => {
  if (window.__autointernshipButton) return;
  window.__autointernshipButton = true;

  // The report is a manila folder (see DESIGN.md): manila cover and index tabs, ink-brown text, a white sheet,
  // and the two marks autofill.js draws on fields, solid green filled and dashed amber left. The edge color
  // keeps the manila readable against a white page (1.7:1 on its own, 6.3:1 with the edge).
  const C = {
    manila: '#E3C27E', edge: '#7A5A24', ink: '#3B2A1A', muted: '#6B5844', sheet: '#FFFFFF',
    brass: '#D9A92E', busy: '#F3E3BE', green: '#1E7B4E', amber: '#9A5D08', amberTint: '#FBF1DE',
  };
  // The stamps' face, League Gothic (fonts/OFL.txt), ships inside the extension: nothing is fetched from the
  // web. A site whose rules block it gets the condensed faces after it.
  const STAMP_FONT = "'AutoInternship Stamp', 'Bahnschrift Condensed', 'Arial Narrow', sans-serif";
  const FIELDS = 'input:not([type=hidden]), select, textarea, button[aria-haspopup="listbox"]';
  let root = null;   // our elements on the page, or null while the button isn't shown
  let timer = null;
  let copy = null;   // the report's text copy beside the form (see placeCopy), or null
  let copyFields = []; // the fields on the page when the copy was made
  let last = null;   // the last fill's result, while "Show report" can bring its panel back
  let busy = false;  // a fill is running (the button stays focusable, so it isn't disabled)

  // Some forms are built from web components that keep their boxes in each component's shadow root
  // (SmartRecruiters' application form). A plain querySelectorAll doesn't look in there, so those pages
  // got no button, and Claude's page tools don't either, so Claude had no file box to attach a resume to
  // (see "File boxes Claude can reach" below). These look inside open shadow roots; closed ones can't be read.
  function shadowRoots() {
    const out = [];
    const walk = (r) => { for (const el of r.querySelectorAll('*')) if (el.shadowRoot) { out.push(el.shadowRoot); walk(el.shadowRoot); } };
    walk(document);
    return out;
  }

  // The element in the page itself that holds el: el, or the outermost component it sits in.
  function outerHost(el) {
    let n = el;
    for (let r = n.getRootNode(); r !== document && r.host; r = n.getRootNode()) n = r.host;
    return n;
  }

  const ours = (el) => !!outerHost(el).closest('#autointernship, .autointernship-file');

  // The page's fields, its own first, then those inside components; ours don't count. Stops at `limit`.
  function pageFields(roots, limit = Infinity) {
    const out = [];
    for (const r of [document, ...roots]) {
      for (const f of r.querySelectorAll(FIELDS)) {
        if (ours(f)) continue;
        out.push(f);
        if (out.length >= limit) return out;
      }
    }
    return out;
  }

  // A frame has a form once it shows a few fields. Job postings without one get no button.
  const hasForm = (roots = shadowRoots()) => pageFields(roots, 3).length >= 3;

  // Inline styles with "all: initial" first, so the site's own CSS can't restyle or hide our elements. Every
  // declaration is !important: a site rule marked !important beat plain inline styles (it could recolor the
  // button or squeeze the panel). The color and color-scheme are set because "all: initial" leaves text the
  // browser's default color, which turns white on a site that declares a dark color scheme: white on our
  // white panel.
  const BASE = `all: initial; box-sizing: border-box; font: 13px/1.45 system-ui, sans-serif; color: ${C.ink}; color-scheme: light;`;
  const important = (s) => s.split(';').map((d) => d.trim()).filter(Boolean).map((d) => `${d} !important`).join('; ');
  const css = (el, s) => el.setAttribute('style', important(`${BASE} ${s}`));
  const setStyle = (el, prop, value) => el.style.setProperty(prop, value, 'important');

  // Inline styles can't say :hover or :focus-visible, and "all: initial" removes the browser's focus ring,
  // so these set them from events. The ring is ink brown, which shows on the page and on the manila.
  // A color may be a function, read at each repaint (the Fill button keeps its busy color while filling).
  function liveStates(el, hover) {
    let over = false;
    let focused = false;
    const pick = (v) => (typeof v === 'function' ? v() : v);
    const paint = () => {
      for (const [prop, [rest, on]] of Object.entries(hover)) setStyle(el, prop, pick(over || focused ? on : rest));
      setStyle(el, 'outline', focused ? `2px solid ${C.ink}` : 'none');
    };
    el.addEventListener('mouseenter', () => { over = true; paint(); });
    el.addEventListener('mouseleave', () => { over = false; paint(); });
    // Only keyboard focus gets the ring, as :focus-visible would: a click focuses a button too.
    el.addEventListener('focus', () => { focused = el.matches(':focus-visible'); paint(); });
    el.addEventListener('blur', () => { focused = false; paint(); });
  }

  let fontAdded = false;
  function addStampFont() {
    if (fontAdded) return;
    fontAdded = true;
    try {
      const face = new FontFace('AutoInternship Stamp', `url(${chrome.runtime.getURL('fonts/league-gothic.woff2')})`);
      document.fonts.add(face);
      face.load().catch(() => {}); // blocked by the site: the stamps use the next face in STAMP_FONT
    } catch (_) { /* no FontFace here, or the extension was reloaded */ }
  }

  function build() {
    root = document.createElement('div');
    root.id = 'autointernship';
    // A tab on the right edge, about a third of the way down the page (or the embedded form's frame).
    // Not in a corner, where sites keep their own menus. The report opens just below the button.
    css(root, 'position: fixed; right: 0; top: 35%; z-index: 2147483647; display: flex; flex-direction: column; align-items: flex-end;');

    // A manila index tab sticking out of the right edge. The border also keeps it a button in Windows'
    // high-contrast mode, where backgrounds drop out and a borderless button turns into bare text.
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'autointernship-fill-button';
    button.textContent = 'Fill with AutoInternship';
    css(button, `cursor: pointer; background: ${C.manila}; color: ${C.ink}; font-weight: 700; padding: 9px 14px; border: 1px solid ${C.edge}; border-right-width: 0; border-radius: 8px 0 0 8px; box-shadow: 0 2px 6px rgba(59,42,26,.3);`);
    liveStates(button, { background: [() => (busy ? C.busy : C.manila), () => (busy ? C.busy : C.brass)] });
    // detail is 0 for a click made with Enter or Space: only then does focus come back to the button after the
    // fill (after a mouse or Claude's click, a stray Enter on a focused button would start a second fill).
    button.addEventListener('click', (e) => { if (e.isTrusted) run(button, e.detail === 0); });

    // Brings back the last report after its × closed it, until the fields it describes are gone.
    const show = document.createElement('button');
    show.type = 'button';
    show.id = 'autointernship-show-report';
    show.textContent = 'Show report';
    css(show, `display: none; cursor: pointer; margin-top: 4px; background: ${C.sheet}; color: ${C.ink}; font-size: 12px; font-weight: 600; padding: 5px 10px; border: 1px solid ${C.edge}; border-right-width: 0; border-radius: 6px 0 0 6px;`);
    liveStates(show, { background: [C.sheet, C.busy] });
    show.addEventListener('click', (e) => { if (e.isTrusted && last) { showReport(last); focusSheet(); } });

    // The panel is a folder: an index tab with its name, a manila cover, and the report on a white sheet.
    const panel = document.createElement('div');
    panel.id = 'autointernship-report';
    panel.setAttribute('role', 'status');
    panel.setAttribute('aria-label', 'AutoInternship report');
    css(panel, 'display: none; position: relative; width: 340px; margin-top: 6px; padding-top: 27px;');
    const label = document.createElement('div');
    label.textContent = 'AutoInternship report';
    label.setAttribute('aria-hidden', 'true');
    css(label, `position: absolute; top: 0; left: 0; height: 28px; padding: 6px 12px 0; background: ${C.manila}; border: 1px solid ${C.edge}; border-bottom-width: 0; border-radius: 8px 8px 0 0; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase;`);
    const cover = document.createElement('div');
    css(cover, `display: block; padding: 9px; background: ${C.manila}; border: 1px solid ${C.edge}; border-right-width: 0; border-radius: 0 0 0 8px; box-shadow: 0 6px 18px rgba(59,42,26,.28);`);
    // The panel's text is in a shadow root: it shows on screen and in screenshots, but not in the page
    // text, which gets the copy beside the form instead (see placeCopy). Otherwise pages read whole would
    // carry the report twice. Only the sheet scrolls, so the close button stays in view on a long report.
    const text = document.createElement('div');
    text.id = 'autointernship-report-text';
    styleSheet(text.attachShadow({ mode: 'open' }));
    addStampFont();
    // Less than the old plain panel's 50vh: the index tab, the cover and the taller button take 54 px, so the
    // folder still ends where the panel always did (about 89% of the window's height).
    css(text, `display: block; max-height: calc(50vh - 54px); overflow: auto; background: ${C.sheet}; border-radius: 3px; box-shadow: 0 1px 2px rgba(59,42,26,.25);`);
    cover.append(text);

    // An × on the cover, centred on the index tab's height; 28 px wide so it's easy to hit. The × is drawn,
    // not typed: a "×" character sits off-centre by a different amount in every font. Claude finds the button
    // by its name, "Close AutoInternship report", never by the ×.
    const close = document.createElement('button');
    close.type = 'button';
    close.id = 'autointernship-report-close';
    close.title = 'Close';
    close.setAttribute('aria-label', 'Close AutoInternship report');
    css(close, `position: absolute; top: 1px; right: 8px; width: 28px; height: 26px; padding: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; background: ${C.sheet}; border: 1px solid ${C.edge}; border-radius: 4px;`);
    const SVG = 'http://www.w3.org/2000/svg';
    const cross = document.createElementNS(SVG, 'svg');
    cross.setAttribute('viewBox', '0 0 12 12');
    cross.setAttribute('aria-hidden', 'true');
    cross.setAttribute('style', important('all: initial; display: block; width: 12px; height: 12px;'));
    for (const d of ['M2 2 10 10', 'M10 2 2 10']) {
      const line = document.createElementNS(SVG, 'path');
      line.setAttribute('d', d);
      line.setAttribute('style', important(`fill: none; stroke: ${C.ink}; stroke-width: 1.8; stroke-linecap: round;`));
      cross.append(line);
    }
    close.append(cross);
    liveStates(close, { background: [C.sheet, C.busy] });
    close.addEventListener('click', () => { closeReport(); button.focus(); });
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeReport(); button.focus(); } });

    panel.append(label, cover, close);
    root.append(button, show, panel);
    attach();
    keeper.observe(document, { childList: true, subtree: true });
  }

  const attach = () => (document.body || document.documentElement).appendChild(root);

  // Some sites replace the whole page when their scripts finish loading (Greenhouse's job boards do,
  // a few seconds in on a slow connection), which takes the button with it. Watch for that and put it
  // straight back, so it doesn't vanish for a moment or for good. It also drops the report once the
  // fields it describes are gone (Workday's next step), so nobody reads a stale list.
  const keeper = new MutationObserver(() => {
    if (root && !root.isConnected) attach();
    if (copyFields.length && copyFields.filter((f) => f.isConnected).length < copyFields.length / 2) dropReport();
  });

  // Claude reads pages with get_page_text, which keeps only the page's main content when there is one
  // (<main>, <article> or a content <div>). The panel lives in <body>, outside all of those, so on
  // Greenhouse job boards and Workday, Claude never saw the report and found every field by screenshot.
  // The form is always in the part that's kept, so a copy of the report goes at the top of it: the <form>
  // with the most fields, or else the closest element holding them all (fields in the site's header or
  // menu don't count). The copy is hidden the way "Skip to main content" links are: invisible and taking
  // no space, but still part of the page text. A field inside a component counts as the component, since
  // the copy has to go in the page itself (closest and contains stop at a shadow root).
  function placeCopy(textValue) {
    removeCopy();
    const fields = pageFields(shadowRoots()).filter((f) => f.getClientRects().length
      && !outerHost(f).closest('header, nav, footer, [role="banner"], [role="navigation"], [role="search"]'));
    if (!fields.length) return;
    const hosts = fields.map(outerHost);
    const forms = new Map();
    for (const h of hosts) { const form = h.closest('form'); if (form) forms.set(form, (forms.get(form) || 0) + 1); }
    let anchor = null;
    let most = 2;
    for (const [form, n] of forms) if (n > most) { anchor = form; most = n; }
    if (!anchor) {
      anchor = hosts[0].parentElement;
      while (anchor && !hosts.every((h) => anchor.contains(h))) anchor = anchor.parentElement;
    }
    if (!anchor) return;
    copy = document.createElement('div');
    copy.id = 'autointernship-report-copy';
    css(copy, 'position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: pre-wrap;');
    copy.textContent = textValue;
    anchor.prepend(copy);
    copyFields = fields;
  }

  function removeCopy() {
    if (copy) copy.remove();
    copy = null;
  }

  // The × or Esc: the panel and its page-text copy go (Claude closes it before clicking a step's buttons), and
  // "Show report" can bring both back while the fields are still there.
  function closeReport() {
    removeCopy();
    if (!root) return;
    setStyle(root.querySelector('#autointernship-report'), 'display', 'none');
    if (last) setStyle(root.querySelector('#autointernship-show-report'), 'display', 'block');
  }

  // The report no longer fits the page (a new fill starts, or the fields it describes are gone): drop it.
  function dropReport() {
    removeCopy();
    copyFields = [];
    last = null;
    if (!root) return;
    setStyle(root.querySelector('#autointernship-report'), 'display', 'none');
    setStyle(root.querySelector('#autointernship-show-report'), 'display', 'none');
  }

  // The button isn't disabled while filling: a disabled button drops keyboard focus to the page. It says it's
  // busy instead and ignores clicks until the fill is done.
  async function run(button, fromKeyboard) {
    if (busy) return;
    busy = true;
    // Filling focuses each field it types into, which would leave keyboard focus wherever the fill ended.
    const hadFocus = fromKeyboard && document.activeElement === button;
    dropReport(); // the last report is out of date as soon as a new fill starts
    // A fill with many dropdowns takes several seconds. A page read in the meantime should say so,
    // rather than look like a page with no report at all (which sends Claude back to screenshots).
    placeCopy('AutoInternship report: still filling this page. Wait a few seconds and read the page again.');
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'Filling…';
    setStyle(button, 'background', C.busy);
    setStyle(button, 'cursor', 'progress');
    let r;
    try {
      r = await chrome.runtime.sendMessage({ type: 'autointernship:fill' });
    } catch (_) {
      r = { ok: false, error: 'AutoInternship was updated. Reload this page and try again.' };
    }
    showReport(r || { ok: false, error: 'No answer from AutoInternship.' });
    busy = false;
    button.removeAttribute('aria-busy');
    button.textContent = 'Fill with AutoInternship';
    setStyle(button, 'background', C.manila);
    setStyle(button, 'cursor', 'pointer');
    if (hadFocus) button.focus({ preventScroll: true });
  }

  // The report as plain text, so it reads the same on screen, in a screenshot and in the page text.
  // Kept short on purpose, because Claude reads all of it on every page: what's left (the part to act on)
  // comes first, one line each; what was filled follows as one compact line, since it's only needed for
  // the application record. Long labels, values and choice lists are cut with "…" (full values are in
  // the profile). Name boxes the site filled differently from the profile get their own "Check" lines
  // up top, because a wrong name is easy to miss in the compact line; on most pages there are none.
  // So does a graduation date the form didn't offer, where the closest one was picked instead: the record
  // should say what the form says and what the real date is.
  const KIND = { textarea: 'text box', 'custom dropdown': 'dropdown', radio: 'choice' };
  const cut = (s, n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; };
  const choices = (opts) => opts.slice(0, 8).map((o) => cut(o, 30)).join(' | ') + (opts.length > 8 ? ` | +${opts.length - 8} more` : '');
  const pair = (f) => `${cut(f.label, 60)} = ${cut(f.value, 60)}`;
  const todoNote = (t) => t.note || `${KIND[t.kind] || t.kind}${t.options ? `: ${choices(t.options)}` : ''}`;
  const tidiedLine = (t) => {
    const what = [t.removed && `removed "${cut(t.removed, 120)}"`, t.joined && `joined ${t.joined} broken line${t.joined > 1 ? 's' : ''}`,
      // phone format (tidyPhone), first name (tidyWorkdayName); emptied: Taleo's stray email (tidyStrayEmail)
      t.now === '' ? `emptied "${cut(t.was, 40)}"` : t.now != null && `"${cut(t.was, 40)}" → "${cut(t.now, 40)}"`];
    return `${cut(t.label, 60)}: ${what.filter(Boolean).join('; ')}`;
  };

  function reportText(r) {
    if (!r.ok) return `AutoInternship couldn't fill this page: ${r.error}`;
    // The saved-answer count lets Claude see when the extension is behind profile.json (see autofill.js).
    const tidied = r.tidied || [];
    const lines = [`AutoInternship report: filled ${r.filled}, left ${r.left}${tidied.length ? `, tidied ${tidied.length}` : ''}.${r.saved != null ? ` Profile: ${r.saved} saved answers.` : ''}`];
    const differ = r.prefilled.filter((f) => f.profile);
    const same = r.prefilled.filter((f) => !f.profile);
    if (differ.length) {
      lines.push('', 'Check: the site filled these differently from the profile:', ...differ.map((f) => `- ${pair(f)} (profile: ${cut(f.profile, 60)})`));
    }
    const nearest = r.fields.filter((f) => f.profile);
    if (nearest.length) {
      lines.push('', "Check: the profile's date isn't offered, so the closest one was picked:", ...nearest.map((f) => `- ${pair(f)} (profile: ${cut(f.profile, 60)})`));
    }
    if (r.todo.length) {
      lines.push('', 'Left for you or Claude (* = required):', ...r.todo.map((t) =>
        `- ${cut(t.label, 90)}${t.required ? '*' : ''} (${todoNote(t)})`));
    }
    // Work descriptions the site copied badly from the resume (see tidyDescription in autofill.js). Said in
    // full, because the record should mention it and Claude can't see the whole box otherwise.
    if (tidied.length) {
      lines.push('', 'Tidied (put in badly by the site or the browser):', ...tidied.map((t) => `- ${tidiedLine(t)}`));
    }
    if (r.fields.length) lines.push('', `Filled: ${r.fields.map(pair).join(' · ')}`);
    if (same.length) lines.push('', `Already filled: ${same.map(pair).join(' · ')}`);
    return lines.join('\n');
  }

  // The panel shows the same report laid out on the folder's sheet: the counts stamped at the top, Check lines
  // in a box of their own (a wrong name about to be sent must not blend into the Filled list), what's left
  // as a list whose lines take you to each field, and the Filled lines small and quiet. Same words as the text
  // copy Claude reads, which reportText makes and nothing here changes.
  const SHEET_CSS = `
    .sheet { font: 13px/1.45 system-ui, sans-serif; color: ${C.ink}; padding: 13px 13px 12px; }
    .sheet:focus { outline: none; }
    .stamps { display: flex; flex-wrap: wrap; gap: 8px; }
    .stamp { display: inline-block; padding: 3px 9px 4px; border: 2px solid ${C.green}; border-radius: 5px; color: ${C.green};
      font-family: ${STAMP_FONT}; font-size: 36px; line-height: .95; letter-spacing: .02em; font-variant-numeric: tabular-nums; }
    .stamp small { display: block; font: 700 10px/1.5 system-ui, sans-serif; letter-spacing: .1em; text-transform: uppercase; }
    .stamp.left { border-style: dashed; border-color: ${C.amber}; color: ${C.amber}; }
    .stamp.tidied { border-color: ${C.edge}; color: ${C.edge}; }
    .meta { margin: 6px 0 0; font-size: 12px; color: ${C.muted}; }
    .check { margin: 12px 0 0; padding: 8px 10px; border: 1px solid ${C.amber}; border-radius: 4px; background: ${C.amberTint}; }
    h3 { margin: 0 0 3px; font-size: 12px; font-weight: 700; }
    ul { margin: 0; padding: 0; list-style: none; }
    li { margin: 2px 0; overflow-wrap: anywhere; }
    .was { color: ${C.muted}; }
    .todo { margin: 12px 0 0; }
    .todo button { all: unset; box-sizing: border-box; display: flex; gap: 8px; width: 100%; padding: 6px 4px; cursor: pointer;
      border-bottom: 1px solid #EFE4CF; border-radius: 3px; }
    .todo button:hover { background: ${C.amberTint}; }
    .todo button:focus-visible { outline: 2px solid ${C.ink}; outline-offset: 1px; }
    .tick { flex: none; width: 14px; height: 14px; margin-top: 2px; border: 2px dashed ${C.amber}; border-radius: 3px; }
    .what { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .what b { font-weight: 600; }
    .req { color: ${C.amber}; font-weight: 700; }
    .note { display: block; font-size: 12px; color: ${C.muted}; }
    .tidy { margin: 12px 0 0; font-size: 12px; }
    .line { margin: 10px 0 0; font-size: 12px; color: ${C.muted}; overflow-wrap: anywhere; }
    .line b { color: ${C.ink}; font-weight: 600; }
    .failed { border: 1px solid #A3261B; border-radius: 4px; padding: 10px 12px; }
    .failed h3 { font-size: 14px; color: #A3261B; margin-bottom: 4px; }
  `;

  // Page styles can't reach into the shadow root. A constructed sheet first; a <style> where that isn't allowed.
  function styleSheet(shadow) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(SHEET_CSS);
      shadow.adoptedStyleSheets = [sheet];
    } catch (_) {
      const style = document.createElement('style');
      style.textContent = SHEET_CSS;
      shadow.prepend(style);
    }
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text; // text only: labels and values come from the job site
    return n;
  }

  function checkBox(title, items) {
    const box = el('section', 'check');
    const list = el('ul');
    for (const f of items) {
      const li = el('li', null, pair(f));
      li.append(' ', el('span', 'was', `(profile: ${cut(f.profile, 60)})`));
      list.append(li);
    }
    box.append(el('h3', null, title), list);
    return box;
  }

  function renderSheet(shadow, r) {
    const old = shadow.querySelector('.sheet');
    if (old) old.remove();
    const sheet = el('div', 'sheet');
    sheet.tabIndex = -1;
    if (!r.ok) {
      const failed = el('section', 'failed');
      failed.append(el('h3', null, "AutoInternship couldn't fill this page"), el('p', null, r.error));
      sheet.append(failed);
      shadow.append(sheet);
      return;
    }
    const tidied = r.tidied || [];
    const stamps = el('div', 'stamps');
    const stamp = (cls, word, n) => { const s = el('span', `stamp ${cls}`); s.append(el('small', null, word), String(n)); return s; };
    stamps.append(stamp('filled', 'Filled', r.filled), stamp('left', 'Left', r.left));
    if (tidied.length) stamps.append(stamp('tidied', 'Tidied', tidied.length));
    sheet.append(stamps);
    if (r.saved != null) sheet.append(el('p', 'meta', `Profile: ${r.saved} saved answers.`));
    const differ = r.prefilled.filter((f) => f.profile);
    const same = r.prefilled.filter((f) => !f.profile);
    if (differ.length) sheet.append(checkBox('Check: the site filled these differently from the profile:', differ));
    const nearest = r.fields.filter((f) => f.profile);
    if (nearest.length) sheet.append(checkBox("Check: the profile's date isn't offered, so the closest one was picked:", nearest));
    if (r.todo.length) {
      const todo = el('section', 'todo');
      const list = el('ul');
      r.todo.forEach((t, i) => {
        const b = el('button');
        b.type = 'button';
        b.title = 'Go to this field';
        const what = el('span', 'what');
        what.append(el('b', null, cut(t.label, 90)));
        if (t.required) what.append(el('span', 'req', '*'));
        what.append(el('span', 'note', todoNote(t)));
        b.append(el('i', 'tick'), what);
        b.addEventListener('click', () => goToField(i));
        const li = el('li');
        li.append(b);
        list.append(li);
      });
      todo.append(el('h3', null, 'Left for you or Claude (* = required):'), list);
      sheet.append(todo);
    }
    if (tidied.length) {
      const box = el('section', 'tidy');
      const list = el('ul');
      for (const t of tidied) list.append(el('li', null, tidiedLine(t)));
      box.append(el('h3', null, 'Tidied (put in badly by the site or the browser):'), list);
      sheet.append(box);
    }
    const line = (word, items) => { const p = el('p', 'line'); p.append(el('b', null, `${word}:`), ` ${items.map(pair).join(' · ')}`); return p; };
    if (r.fields.length) sheet.append(line('Filled', r.fields));
    if (same.length) sheet.append(line('Already filled', same));
    shadow.append(sheet);
  }

  // A "Left" line's field: the one autofill.js tagged with that line's place in the list.
  function goToField(i) {
    const sel = `[data-autointernship-todo="${i}"]`;
    let field = null;
    for (const r of [document, ...shadowRoots()]) { field = r.querySelector(sel); if (field) break; }
    if (!field) return;
    field.scrollIntoView({ block: 'center', behavior: 'instant' });
    // A checkbox or radio group is often marked on its label or wrapper; the box inside takes the focus.
    const target = field.matches(FIELDS) ? field : field.querySelector(FIELDS) || field;
    try { target.focus({ preventScroll: true }); } catch (_) { /* not focusable: the scroll is enough */ }
  }

  function focusSheet() {
    const shadow = root && root.querySelector('#autointernship-report-text').shadowRoot;
    const target = shadow && (shadow.querySelector('.todo button') || shadow.querySelector('.sheet'));
    if (target) target.focus();
  }

  function showReport(r) {
    last = r;
    const panel = root.querySelector('#autointernship-report');
    const value = reportText(r);
    renderSheet(panel.querySelector('#autointernship-report-text').shadowRoot, r);
    placeCopy(value);
    setStyle(panel, 'display', 'block');
    setStyle(root.querySelector('#autointernship-show-report'), 'display', 'none');
  }

  // While the switch is on, checks every 1.5 seconds: shows the button once the frame has a form (forms
  // often load after the page), and as a backup to the keeper above, puts it back if a redraw dropped it.
  // The same checks keep the "Open this form on its own page" link and the file boxes in place (see below).
  // Turning the switch off removes them.
  function update(on) {
    clearInterval(timer);
    if (!on) {
      timer = null;
      keeper.disconnect(); removeCopy(); copyFields = []; last = null; if (root) root.remove(); root = null;
      if (openLink) openLink.remove(); openLink = null; told = 0;
      for (const box of fileBoxes.values()) box.wrap.remove();
      fileBoxes.clear();
      return;
    }
    const check = () => {
      const roots = shadowRoots();
      if (!root) { if (hasForm(roots)) build(); } else if (!root.isConnected) attach();
      if (FRAMED_FORM()) tellTop();
      placeOpenLink();
      placeFileBoxes(roots);
    };
    check();
    timer = setInterval(check, 1500);
  }

  /* "Open this form on its own page"
     iCIMS shows its last step's forms (veteran, disability and similar self-ID forms) in a frame from another
     iCIMS address, and Claude's page tools can't see inside a frame: not the fields, not this report, not
     the signature box or Submit. The address of that frame isn't readable from the page either. So the
     frame tells the page above it, through background.js, and the page shows a link to the form's own
     address just above the frame. Opened that way the form is an ordinary page, Fill button included.
     iCIMS's job portal does the same with whole steps (Candidate Profile, questions) after a sign-in: the step
     sits in "iCIMS Content iFrame" (/jobs/<id>/...), and a new tab opened at the step's address went back to the
     login page for a new candidate (Panasonic, 2026-12-15). So such a frame gets a link too: its own address in
     iCIMS's plain mobile view (background.js), in the same visit. A forms frame's link wins over it. */
  const ICIMS_PORTAL = /^\/jobs\/\d+\//;
  const FRAMED_FORM = () => window !== window.top && /\.icims\.com$/.test(location.hostname)
    && (location.pathname.startsWith('/forms') || ICIMS_PORTAL.test(location.pathname));
  let told = 0;       // tries at telling the page above (in a framed form)
  let openLink = null; // the link (on the page above)

  // In the framed form: tell the page above until it has the link (its script may load after ours).
  async function tellTop() {
    if (told < 0 || told > 20 || !hasForm()) return;
    told++;
    try {
      const r = await chrome.runtime.sendMessage({ type: 'autointernship:framed-form' });
      if (r && r.ok) told = -1;
    } catch (_) { /* the extension was reloaded; nothing to do */ }
  }

  const formsLink = (u) => { try { return new URL(u).pathname.startsWith('/forms'); } catch (_) { return false; } };

  function showOpenLink(url) {
    if (openLink && openLink.isConnected && formsLink(openLink.href) && !formsLink(url)) return; // the form's own page first
    if (!openLink) {
      openLink = document.createElement('a');
      openLink.id = 'autointernship-open-frame';
      openLink.textContent = 'Open this form on its own page (AutoInternship)';
      css(openLink, `display: inline-block; margin: 8px 0; padding: 6px 10px; background: ${C.manila}; border: 1px solid ${C.edge}; border-radius: 6px; color: ${C.ink}; font-weight: 700; text-decoration: underline; cursor: pointer;`);
      liveStates(openLink, { background: [C.manila, C.brass] });
    }
    openLink.href = url;
    placeOpenLink();
  }

  function placeOpenLink() {
    if (!openLink || openLink.isConnected) return;
    const host = new URL(openLink.href).host;
    const frame = document.querySelector('iframe#icims_formFrame')
      || [...document.querySelectorAll('iframe')].find((f) => { try { return new URL(f.src).host === host; } catch (_) { return false; } });
    if (frame && frame.parentNode) frame.parentNode.insertBefore(openLink, frame);
    else if (document.body) document.body.prepend(openLink);
  }

  /* File boxes Claude can reach
     A file box inside a component's shadow root has no reference in Claude's page tools, so its file upload
     tool can't reach it (SmartRecruiters' Resume box). Below each such box shown on the page goes a plain
     one of ours, named after its section ("Resume file (AutoInternship)"). A file put in ours is handed to
     the site's box, the way a file you pick reaches it, and a line under it says whether the form shows it. */
  const fileBoxes = new Map(); // the site's file box → ours
  let fileCount = 0;

  function placeFileBoxes(roots) {
    // First drop ours whose site box is gone (the site redrew it), so a new one takes its name.
    for (const [real, box] of fileBoxes) if (!real.isConnected) { box.wrap.remove(); fileBoxes.delete(real); }
    for (const r of roots) {
      if (root && root.contains(outerHost(r.host))) continue;
      for (const real of r.querySelectorAll('input[type="file"]')) {
        let box = fileBoxes.get(real);
        // r.host is the box's own component; the input itself is often hidden behind the component's label.
        if (real.disabled || !r.host.getClientRects().length) { if (box) box.wrap.remove(); continue; }
        if (!box) { box = makeFileBox(real); fileBoxes.set(real, box); }
        if (!box.wrap.isConnected) {
          const at = boxAnchor(real);
          if (!box.named) nameFileBox(box, at);
          if (at.parentElement && at !== document.body) at.after(box.wrap); else document.body.append(box.wrap);
        }
        // In case a file arrived without a change event (the upload tool sets files from outside the page).
        handOver(box);
      }
    }
  }

  // Ours goes just below the component, and outside any other component's children: one slotted into a
  // component (SmartRecruiters puts its file box inside a form-field component) would be laid out by it.
  function boxAnchor(real) {
    let h = outerHost(real);
    while (h.parentElement && h.parentElement.shadowRoot) h = h.parentElement;
    return h;
  }

  function makeFileBox(real) {
    const id = `autointernship-file-${++fileCount}`;
    const wrap = document.createElement('div');
    wrap.className = 'autointernship-file';
    // Dashed amber until the form shows the file, then solid green: the same two marks as the fields.
    css(wrap, `display: block; margin: 8px 0; padding: 8px 10px; border: 2px dashed ${C.amber}; border-radius: 6px; background: ${C.sheet};`);
    const label = document.createElement('label');
    label.htmlFor = id;
    css(label, 'display: block; font-weight: 600; margin-bottom: 4px;');
    const input = document.createElement('input');
    input.type = 'file';
    input.id = id;
    if (real.accept) input.accept = real.accept;
    input.multiple = real.multiple;
    input.style.cssText = 'display: block; font: 13px system-ui, sans-serif;'; // not "all: initial": it hides the file button
    const status = document.createElement('div');
    css(status, `display: block; margin-top: 4px; color: ${C.muted};`);
    status.textContent = "A file put here goes to the form's box above.";
    wrap.append(label, input, status);
    const box = { wrap, label, input, status, real, named: false, sent: '' };
    input.addEventListener('change', () => handOver(box));
    input.addEventListener('input', () => handOver(box));
    return box;
  }

  // The section's name: the nearest short text above the component that isn't a question of its own
  // ("Resume"), else the box's own label, else "File".
  function nameFileBox(box, at) {
    const clean = (t) => (t || '').replace(/\s+/g, ' ').trim();
    const hasFields = (el) => el.matches(FIELDS) || !!el.querySelector(FIELDS) || subRoots(el).some((r) => r.querySelector(FIELDS));
    let name = '';
    search: for (let n = at, up = 0; n && n !== document.body && up < 6; n = n.parentElement, up++) {
      for (let s = n.previousElementSibling; s; s = s.previousElementSibling) {
        if (s.closest('#autointernship, .autointernship-file') || /^(STYLE|SCRIPT|TEMPLATE|NOSCRIPT)$/.test(s.tagName) || !s.getClientRects().length) continue;
        if (hasFields(s)) break search;
        const t = clean(s.textContent);
        if (t && t.length <= 60) { name = t; break search; }
      }
    }
    if (!name) name = clean([...(box.real.labels || [])].map((l) => l.textContent).join(' ') || box.real.getAttribute('aria-label'));
    // The box's own label is often just its button ("Choose a file or drop it here"), which names nothing.
    if (!name || name.length > 60 || /^(choose|select|browse|drop|upload|attach)( an?| your)? files?\b|^browse\b/i.test(name)) name = 'File';
    let full = /\bfile$/i.test(name) ? `${name} (AutoInternship)` : `${name} file (AutoInternship)`;
    const taken = new Set([...fileBoxes.values()].filter((b) => b !== box && b.named).map((b) => b.label.textContent));
    for (let i = 2; taken.has(full); i++) full = full.replace(/( \d+)? \(AutoInternship\)$/, ` ${i} (AutoInternship)`);
    box.label.textContent = full;
    box.input.setAttribute('aria-label', full);
    box.named = true;
  }

  // Shadow roots inside el (el's own included), for looking at a component's contents.
  function subRoots(el) {
    const out = [];
    const walk = (r) => { for (const n of r.querySelectorAll('*')) if (n.shadowRoot) { out.push(n.shadowRoot); walk(n.shadowRoot); } };
    if (el.shadowRoot) { out.push(el.shadowRoot); walk(el.shadowRoot); }
    walk(el);
    return out;
  }

  const deepText = (el) => [el.textContent, ...subRoots(el).map((r) => r.textContent)].join(' ');

  function handOver(box) {
    const files = [...(box.input.files || [])];
    if (!files.length) return;
    const key = files.map((f) => `${f.name}:${f.size}:${f.lastModified}`).join('|');
    if (key === box.sent) return;
    box.sent = key;
    const send = box.real.multiple ? files : files.slice(0, 1);
    const names = send.map((f) => `"${f.name}"`).join(', ');
    try {
      const dt = new DataTransfer();
      for (const f of send) dt.items.add(f);
      box.real.files = dt.files;
      // composed: some components listen for these outside their own shadow root.
      box.real.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      box.real.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    } catch (_) {
      box.status.textContent = "AutoInternship couldn't hand this file to the form. Attach it in the form's own box.";
      return;
    }
    box.status.textContent = `Handing ${names} to the form…`;
    // The site's box often empties itself once it has read the file, so whether it took it shows only in what
    // the form displays: the file's name, somewhere in the component above ours.
    const at = boxAnchor(box.real);
    const started = Date.now();
    const look = () => {
      if (box.sent !== key) return; // another file came since
      if (send.every((f) => deepText(at).includes(f.name))) {
        box.status.textContent = `The form shows ${names}.`;
        setStyle(box.wrap, 'border-style', 'solid');
        setStyle(box.wrap, 'border-color', C.green);
      } else if (Date.now() - started < 5000) {
        setTimeout(look, 300);
      } else {
        box.status.textContent = `Handed ${names} to the form, but the form doesn't show its name. Check it with a screenshot.`;
      }
    };
    setTimeout(look, 300);
  }

  // Only the page at the top shows the link; background.js sends it the framed form's own address.
  if (window === window.top) {
    chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
      if (!msg || msg.type !== 'autointernship:open-frame' || !timer) return false; // !timer: the switch is off
      showOpenLink(msg.url);
      reply({ ok: true });
      return false;
    });
  }

  const isOn = (settings) => !settings || settings.fillButton !== false;
  chrome.storage.local.get('settings').then(({ settings }) => update(isOn(settings)));
  chrome.storage.onChanged.addListener((changes) => { if (changes.settings) update(isOn(changes.settings.newValue)); });
})();
