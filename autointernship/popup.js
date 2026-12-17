const $ = (s) => document.querySelector(s);
const IS_EDGE = navigator.userAgent.includes('Edg/');
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const cut = (s, n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; };
const SHOW_LEFT = 5; // the popup is small: the rest of what's left is on the page, marked with a dashed outline
let busy = false;    // a fill is running (the button stays focusable, so it isn't disabled)

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text; // text only: labels come from the job site
  return n;
}

// The same stamps as the report on the page (bridge.js): solid green filled, dashed amber left.
function stamp(cls, word, n) {
  const s = el('span', `stamp ${cls}`);
  s.append(el('small', null, word), ` ${n}`);
  return s;
}

function showResult(r) {
  $('#legend').hidden = true;
  $('#next').hidden = true;
  const box = $('#result');
  box.textContent = '';
  const tidied = (r.tidied || []).length;
  const todo = r.todo || [];

  const stamps = el('div', 'stamps');
  stamps.append(stamp('filled', 'Filled', r.filled), stamp('left', 'Left', r.left));
  if (tidied) stamps.append(stamp('tidied', 'Tidied', tidied));
  box.append(stamps);

  // What's left, as on the page's report, so you know what to finish without hunting for it.
  if (r.left) {
    const section = el('section', 'left-list');
    const list = el('ul');
    for (const t of todo.slice(0, SHOW_LEFT)) {
      const li = el('li');
      const label = el('span', 'label', cut(t.label, 120));
      label.title = t.label;
      li.append(el('i', 'mark todo'), label);
      if (t.required) li.append(el('span', 'req', '*'));
      list.append(li);
    }
    section.append(el('h2', null, todo.some((t) => t.required) ? 'Left for you or Claude (* = required)' : 'Left for you or Claude'), list);
    const more = r.left - Math.min(todo.length, SHOW_LEFT);
    section.append(el('p', 'more', more > 0
      ? `+${more} more on the page, outlined in dashes`
      : 'Each is outlined in dashes on the page.'));
    box.append(section);
  }

  const notes = [];
  if (r.resume) notes.push(`Attached ${r.resume}.`);
  if (tidied) notes.push(`Tidied ${count(tidied, 'box', 'boxes')} the site copied badly from your resume.`);
  if (!r.filled && !r.left && !tidied) notes.push('No form fields found here. If the form opens in a pop-up, open it first, then fill again.');
  if (notes.length) box.append(el('p', 'note', notes.join(' ')));
}

// Plain words and what to do next for the errors people meet; the browser's own message stays in the tooltip.
function plainError(msg) {
  if (/chrome:|edge:|chrome-extension:|extensions gallery|webstore|cannot be scripted/i.test(msg)) {
    return ['Your browser doesn’t let extensions fill this page.', 'Open the job application in this tab, then press Fill again.'];
  }
  if (/file:/i.test(msg)) {
    return ['AutoInternship can’t fill files on your computer.', 'Open the application on its website, then press Fill again.'];
  }
  if (/error page|frame was removed|No frame with id/i.test(msg)) {
    return ['This page didn’t finish loading.', 'Reload it, then press Fill again.'];
  }
  if (/No tab with id|No current window|tab was closed/i.test(msg)) {
    return ['The tab closed or changed while filling.', 'Open the application again, then press Fill.'];
  }
  if (/Cannot access|must request permission/i.test(msg)) {
    return ['AutoInternship can’t reach this page right now.', 'Close this popup, open it again on the application, and press Fill.'];
  }
  return ['Couldn’t fill this page.', 'Reload it and try again, or press the Fill tab on the page’s right edge.'];
}

function showError(err) {
  const msg = String((err && err.message) || err);
  const [what, next] = plainError(msg);
  const box = $('#error');
  box.textContent = '';
  box.append(el('b', null, what), next);
  box.title = msg;
}

function clearError() {
  $('#error').textContent = '';
  $('#error').removeAttribute('title');
}

async function init() {
  const { profile: stored, settings } = await chrome.storage.local.get(['profile', 'settings']);
  const profile = Object.assign(AutoInternship.defaults(), stored || {});
  const empty = AutoInternship.isEmpty(profile);
  $('#emptyState').hidden = !empty;
  $('#ready').hidden = empty;

  const openProfile = () => chrome.runtime.openOptionsPage();
  $('#editProfile').addEventListener('click', openProfile);
  $('#setup').addEventListener('click', openProfile);

  if (!empty) {
    const who = $('#who');
    who.append('Filling as ');
    who.append(el('strong', null, AutoInternship.fullName(profile) || profile.email));
    // Only the size is read, not the file: the popup only needs to know there is one.
    const resumeBytes = await Promise.resolve().then(() => chrome.storage.local.getBytesInUse('resume')).catch(() => 0);
    $('#fillHint').textContent = resumeBytes ? 'Attaches your resume' : 'No resume saved, so none is attached';
    // Unlike the popup, the Fill tab on the page never attaches the stored resume (Claude attaches a tailored one).
    $('#next').hidden = !!(settings && settings.fillButton === false);
  }

  $('#fill').addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    const btn = $('#fill');
    btn.setAttribute('aria-disabled', 'true');
    btn.textContent = 'Filling…';
    clearError();
    $('#result').textContent = ''; // the last fill's stamps don't describe this one
    $('#legend').hidden = false;
    let ok = true;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      showResult(await runFill(tab.id));
    } catch (err) {
      ok = false;
      showError(err);
    } finally {
      busy = false;
      btn.removeAttribute('aria-disabled');
      btn.textContent = ok ? 'Fill again' : 'Try again';
    }
  });

  chrome.commands.getAll((cmds) => {
    const foot = $('#shortcut');
    const cmd = cmds.find((c) => c.name === 'fill-page');
    if (cmd && cmd.shortcut) {
      foot.textContent = `Shortcut: ${cmd.shortcut}`;
    } else {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'link-btn';
      b.textContent = 'Set a keyboard shortcut';
      b.addEventListener('click', () => chrome.tabs.create({ url: IS_EDGE ? 'edge://extensions/shortcuts' : 'chrome://extensions/shortcuts' }));
      foot.append(b);
    }
  });
}

init();
