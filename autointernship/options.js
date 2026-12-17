const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const LISTS = ['work', 'projects', 'education', 'savedAnswers'];
const MAX_RESUME = 4 * 1024 * 1024;
const UNDO_MS = 8000;
// roleTypes stays one comma-separated string ("software, data"), the kinds find_internships.py sorts titles into.
// Words typed before these boxes existed (such as "AI/ML", which the script also reads) are kept after them.
const ROLE_TYPES = ['software', 'data', 'hardware', 'product', 'quant'];

let profile = AutoInternship.defaults();
let settings = {};       // the stored settings: the Fill button switch and the two profile.json times (below)
let hasResume = false;
let saveTimer = null;
const ownWrites = new Set(); // the profiles this page is saving (see same()), so their change events are passed over
let restoreUndo = null;  // what Restore from backup replaced, until the next edit
const undos = {};        // per list, the entry Remove took out, while its Undo is on offer

function make(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function button(text, onClick, label) {
  const b = make('button', 'link-btn', text);
  b.type = 'button';
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}

const clean = (v) => String(v ?? '').trim();

// A profile as text with every object's keys sorted. Chrome's storage hands objects back with their keys in its own
// order, so plain JSON of what this page saved wouldn't match what the change event carries.
function same(v) {
  if (Array.isArray(v)) return `[${v.map(same).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${same(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}

// Saves the profile (and settings, when given), noting it as this page's own write until its change event arrives.
async function write(data) {
  const mine = same(data.profile);
  ownWrites.add(mine);
  try {
    await chrome.storage.local.set(data);
  } catch (err) {
    ownWrites.delete(mine);
    throw err;
  }
}

// A stored or restored profile in today's shape: every field there, lists as lists of complete entries.
function normalize(data) {
  const p = AutoInternship.tidyProfile(Object.assign(AutoInternship.defaults(), data && typeof data === 'object' ? data : {}));
  for (const kind of LISTS) {
    p[kind] = Array.isArray(p[kind])
      ? p[kind].filter((x) => x && typeof x === 'object').map((x) => Object.assign(AutoInternship.blank[kind](), x))
      : [];
  }
  return p;
}

/* ---------- Saving ---------- */

function setStatus(state, text, detail) {
  const box = $('#saveStatus');
  box.classList.toggle('failed', state === 'failed');
  $('.mark', box).className = `mark ${state === 'failed' ? 'failed' : state === 'saving' ? 'todo' : 'ready'}`;
  $('#saveText').textContent = text;
  $('#saveRetry').hidden = state !== 'failed';
  if (detail) box.title = detail; else box.removeAttribute('title');
}

function scheduleSave() {
  setStatus('saving', 'Saving…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 400);
}

// Claude reads profile.json, the file Download backup saves, so the page keeps two times in settings (never in
// the profile, which is what that file holds): when the backup was last downloaded and when the profile last
// changed after that. Only the change from "up to date" to "changed" is written: a settings write wakes the
// Fill button's script in every open job-site frame, so edits made while it's already "changed" don't write it.
function settingsAfterEdit() {
  const d = settings.downloadedAt;
  if (d == null || settings.profileChangedAt > d) return null;
  return { ...settings, profileChangedAt: Date.now() };
}

async function save() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const data = { profile };
  const next = settingsAfterEdit();
  if (next) data.settings = next;
  try {
    await write(data);
    if (next) settings = next;
    setStatus('saved', 'Saved');
    renderFreshness();
    return true;
  } catch (err) {
    setStatus('failed', 'Couldn’t save your changes.', String((err && err.message) || err));
    return false;
  }
}

$('#saveRetry').addEventListener('click', save);

// Restore from backup and changes from another tab replace the whole profile at once.
async function replaceProfile(next, nextSettings) {
  clearTimeout(saveTimer);
  saveTimer = null;
  LISTS.forEach(clearUndo);
  profile = next;
  renderAll();
  try {
    await write({ profile, settings: nextSettings });
    settings = nextSettings;
    setStatus('saved', 'Saved');
    return true;
  } catch (err) {
    setStatus('failed', 'Couldn’t save your changes.', String((err && err.message) || err));
    return false;
  } finally {
    renderFreshness();
  }
}

/* ---------- profile.json: up to date or not ---------- */

function freshState() {
  if (AutoInternship.isEmpty(profile)) return null;
  if (settings.downloadedAt == null) return 'unknown'; // never downloaded since the page kept track
  return settings.profileChangedAt > settings.downloadedAt ? 'stale' : 'current';
}

const FRESH = {
  stale: ['profile.json: changed since your last download', 'profile.json changed'],
  unknown: ['profile.json: may be out of date', 'profile.json may be old'],
  current: ['profile.json: up to date', 'profile.json up to date'],
};

function renderFreshness() {
  const box = $('#freshness');
  const state = freshState();
  box.hidden = !state;
  if (state) {
    $('.mark', box).className = `mark ${state === 'current' ? 'ready' : 'todo'}`;
    $('#freshText .long').textContent = FRESH[state][0];
    $('#freshText .short').textContent = FRESH[state][1];
    $('#freshDownload').hidden = state === 'current';
    if (state === 'current') box.title = `Downloaded ${new Date(settings.downloadedAt).toLocaleString()}`;
    else box.removeAttribute('title');
  }
  renderMarks();
}

function flash(btn, text) {
  const original = btn.dataset.label || btn.textContent;
  btn.dataset.label = original;
  btn.textContent = text;
  setTimeout(() => { btn.textContent = original; }, 1600);
}

// Named profile.json because that's the file the internship-application skill reads from the job-search folder.
// A change still waiting to be saved is saved first, so the file and the "up to date" mark both include it.
async function downloadBackup(btn) {
  if (saveTimer && !(await save())) return;
  const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
  AutoInternship.download('profile.json', blob);
  settings = { ...settings, downloadedAt: Date.now() };
  try { await chrome.storage.local.set({ settings }); } catch (_) { /* the file is downloaded either way */ }
  renderFreshness();
  if (btn.id === 'freshDownload') $('#freshness').focus(); // its button is gone now that it's up to date
  else flash(btn, 'Downloaded');
}

$('#exportJson').addEventListener('click', (e) => downloadBackup(e.currentTarget));
$('#freshDownload').addEventListener('click', (e) => downloadBackup(e.currentTarget));

/* ---------- Section marks and the current section ---------- */

const filled = (v) => clean(v) !== '';
const allFilled = (obj, keys) => keys.every((k) => filled(obj[k]));

// Each section's mark in the list of sections: solid green when what forms usually ask there is filled, dashed
// amber when some of it is empty. Links, self-identification, saved answers and Claude's instructions are yours
// to leave empty, so they get no mark; nor do Experience and Projects until they have an entry.
const SECTION_MARKS = {
  you: () => allFilled(profile, ['firstName', 'lastName', 'email', 'phone', 'street', 'city', 'state', 'postalCode', 'country']),
  education: () => profile.education.length > 0 && allFilled(profile.education[0], ['school', 'degree', 'field', 'start', 'end']),
  eligibility: () => allFilled(profile, ['workAuthorized', 'authCountry', 'needsSponsorship', 'needsSponsorshipForInternship',
    'governmentEmployee', 'governmentRelative', 'atLeast18', 'willingToRelocate']),
  student: () => allFilled(profile, ['expectedGraduation', 'classStanding', 'enrolled', 'returningToSchool', 'internshipTerm',
    'availableFrom', 'availableUntil']),
  work: () => (profile.work.length ? profile.work.every((w) => allFilled(w, ['title', 'company', 'start', 'end'])) : null),
  projects: () => (profile.projects.length ? profile.projects.every((p) => filled(p.name)) : null),
  resume: () => hasResume && filled(profile.skills),
  backup: () => { const s = freshState(); return s ? s === 'current' : null; },
};

function markText(section, ready) {
  if (section === 'backup') return { stale: 'profile.json changed since your last download', unknown: 'profile.json may be out of date', current: 'profile.json up to date' }[freshState()];
  return ready ? 'Ready for forms' : 'Something forms ask is empty';
}

function renderMarks() {
  for (const a of $$('a[data-section]')) {
    const fn = SECTION_MARKS[a.dataset.section];
    const ready = fn ? fn() : null;
    $('.mark', a).className = `mark${ready === true ? ' ready' : ready === false ? ' todo' : ''}`;
    const text = ready == null ? '' : markText(a.dataset.section, ready);
    $('[data-mark-text]', a).textContent = text ? `, ${text[0].toLowerCase()}${text.slice(1)}` : '';
    if (text) a.title = text; else a.removeAttribute('title');
  }
}

// The section you're reading is the current one in both lists of sections (aria-current): the last one whose top
// has passed under the top bar, or the last of all at the bottom of the page, where short ones never get there.
function trackSections() {
  const sections = $$('main section[id]');
  const strip = $('#tocStrip');
  let current = null;
  const pick = () => {
    const line = $('#topbar').offsetHeight + 32;
    let id = sections[0].id;
    for (const s of sections) if (s.getBoundingClientRect().top <= line) id = s.id;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) id = sections[sections.length - 1].id;
    if (id === current) return;
    current = id;
    for (const a of $$('a[data-section]')) {
      if (a.dataset.section === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    }
    const tab = $(`a[data-section="${id}"]`, strip);
    if (tab && strip.offsetParent) strip.scrollTo({ left: tab.offsetLeft - 18, behavior: 'smooth' });
  };
  const io = new IntersectionObserver(pick, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1] });
  sections.forEach((s) => io.observe(s));
  window.addEventListener('scrollend', pick);
  pick();
}

/* ---------- Rendering ---------- */

function renderFields() {
  $$('[data-key]').forEach((el) => { el.value = profile[el.dataset.key] ?? ''; });
}

function roleParts(value) {
  const parts = String(value || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  return {
    ticked: new Set(parts.map((x) => x.toLowerCase()).filter((x) => ROLE_TYPES.includes(x))),
    others: parts.filter((x) => !ROLE_TYPES.includes(x.toLowerCase())),
  };
}

function renderRoleTypes() {
  const { ticked, others } = roleParts(profile.roleTypes);
  for (const box of $$('[data-role]')) box.checked = ticked.has(box.dataset.role);
  const hint = $('#roleHint');
  hint.textContent = '';
  if (!others.length) {
    hint.textContent = 'None ticked means any kind.';
    return;
  }
  hint.append(`Also applies, from before these boxes: ${others.join(', ')}. `, button(others.length === 1 ? 'Remove it' : 'Remove them', () => {
    profile.roleTypes = [...roleParts(profile.roleTypes).ticked].join(', ');
    $('[data-key="roleTypes"]').value = profile.roleTypes;
    renderRoleTypes();
    $('[data-role]').focus(); // the button is gone
    edited();
  }, `Remove ${others.join(', ')} from the kinds of roles`));
}

function renderGradHint() {
  const end = clean(profile.education[0] && profile.education[0].end);
  $('#gradHint').textContent = end ? `Your first school under Education ends ${end}.` : 'Usually the End of your first school under Education.';
}

// Shown while the profile is empty, and afterwards while it holds what a restore started there said.
function renderIntro() {
  $('#restoreFirst').hidden = !AutoInternship.isEmpty(profile) && !$('#introNote').textContent;
}

const LEGEND = {
  education: (x) => ['School', x.school],
  work: (x) => ['Experience', [x.title, x.company].map(clean).filter(Boolean).join(', ')],
  projects: (x) => ['Project', x.name],
  savedAnswers: (x) => ['Saved answer', filled(x.match) ? `“${clean(x.match)}”` : ''],
};

function entryName(kind, i) {
  const [word, detail] = LEGEND[kind](profile[kind][i]);
  return `${word} ${i + 1}${clean(detail) ? `: ${clean(detail)}` : ''}`;
}

// The legend names the entry, and so do its buttons, which otherwise all read "Move up" and "Remove".
function nameEntry(node, kind, i) {
  const name = entryName(kind, i);
  $('legend', node).textContent = name;
  const up = $('[data-action="up"]', node);
  if (up) up.setAttribute('aria-label', `Move up ${name}`);
  $('[data-action="remove"]', node).setAttribute('aria-label', `Remove ${name}`);
}

const entryNode = (kind, i) => $(`[data-list="${kind}"]`).children[i];

function renderList(kind) {
  const box = $(`[data-list="${kind}"]`);
  const tpl = $(`#${kind}Tpl`);
  box.textContent = '';
  profile[kind].forEach((item, i) => {
    const node = tpl.content.firstElementChild.cloneNode(true);
    node.dataset.index = i;
    node.querySelectorAll('[data-field]').forEach((el) => {
      el.value = item[el.dataset.field] ?? '';
      const id = `${kind}-${i}-${el.dataset.field}`;
      const describe = [];
      if (el.dataset.hint) {
        const hint = make('small', 'hint', el.dataset.hint);
        hint.id = `${id}-hint`;
        el.closest('.field').append(hint);
        describe.push(hint.id);
      }
      if (el.dataset.check) {
        const msg = make('small', 'field-msg');
        msg.id = `${id}-msg`;
        msg.setAttribute('aria-live', 'polite');
        el.closest('.field').append(msg);
        describe.push(msg.id);
      }
      if (describe.length) el.setAttribute('aria-describedby', describe.join(' '));
    });
    const up = $('[data-action="up"]', node);
    if (up) up.hidden = i === 0;
    nameEntry(node, kind, i);
    box.appendChild(node);
  });
  $(`[data-empty="${kind}"]`).hidden = profile[kind].length > 0;
}

function renderAll() {
  renderFields();
  LISTS.forEach(renderList);
  renderRoleTypes();
  renderGradHint();
  renderIntro();
  renderMarks();
}

// The self-identification dropdowns get their choices from shared.js, where autofill.js's matching
// codes are listed too. Runs before the first render, so saved choices show up.
$$('select[data-choices]').forEach((sel) => {
  for (const [value, text] of Object.entries(AutoInternship.SELF_ID_LABELS[sel.dataset.choices])) sel.add(new Option(text, value));
});

// Below 780 px the list beside the page is hidden and the top bar shows the same tabs in a row.
$$('#toc a').forEach((a) => $('#tocStrip').append(a.cloneNode(true)));

// The sticky top bar's height, for scroll-padding-top and the list's position (styles.css).
const head = $('#topbar');
new ResizeObserver(() => document.documentElement.style.setProperty('--head-h', `${head.offsetHeight}px`)).observe(head);

/* ---------- Quiet checks ---------- */

// After you leave a box: a short note under an email, phone number or link that looks wrong. They never stop a
// save, and links work without https:// (AutoInternship adds it).
function linkCheck(v) {
  if (/\s/.test(v)) return 'Links can’t have spaces in them.';
  const host = v.replace(/^[a-z][a-z+.-]*:\/\//i, '').split(/[/?#]/)[0];
  return /\.[a-z]{2,}(:\d+)?$/i.test(host) ? '' : 'This doesn’t look like a web address, such as example.com/your-page.';
}

const CHECKS = {
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'This doesn’t look like an email address, such as name@example.com.'),
  phone: (v) => {
    const n = v.replace(/\D/g, '').length;
    return n >= 7 && n <= 15 ? '' : `This has ${n} digit${n === 1 ? '' : 's'}; phone numbers have 7 to 15, counting the country code.`;
  },
  linkedin: (v) => linkCheck(v) || (/linkedin\.com\//i.test(v) ? '' : 'LinkedIn profile links look like linkedin.com/in/your-name.'),
  github: (v) => linkCheck(v) || (/github\.com\//i.test(v) ? '' : 'GitHub links look like github.com/your-name.'),
  portfolio: linkCheck,
  website: linkCheck,
  link: linkCheck,
};

function checkField(el) {
  const fn = CHECKS[el.dataset.key || el.dataset.check];
  const out = fn && el.closest('.field') && $('.field-msg', el.closest('.field'));
  if (!out) return;
  const v = el.value.trim();
  const msg = v ? fn(v) : '';
  out.textContent = msg;
  if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
}

document.addEventListener('focusout', (e) => {
  if (e.target.matches && e.target.matches('[data-key], [data-check]')) checkField(e.target);
});

/* ---------- Editing ---------- */

function edited() {
  dropRestoreUndo();
  renderMarks();
  scheduleSave();
}

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.key) {
    profile[el.dataset.key] = el.value;
  } else if (el.dataset.field) {
    const entry = el.closest('[data-index]');
    const kind = entry.parentElement.dataset.list;
    const i = Number(entry.dataset.index);
    profile[kind][i][el.dataset.field] = el.value;
    nameEntry(entry, kind, i);
    if (kind === 'education' && i === 0) renderGradHint();
  } else {
    return;
  }
  if (el.hasAttribute('aria-invalid')) checkField(el); // clears the note as soon as it's fixed
  edited();
});

document.addEventListener('change', (e) => {
  if (!e.target.matches('[data-role]')) return;
  const { others } = roleParts(profile.roleTypes);
  const ticked = $$('[data-role]').filter((b) => b.checked).map((b) => b.dataset.role);
  profile.roleTypes = [...ticked, ...others].join(', ');
  $('[data-key="roleTypes"]').value = profile.roleTypes;
  edited();
});

document.addEventListener('click', (e) => {
  const add = e.target.closest('[data-add]');
  if (add) {
    const kind = add.dataset.add;
    profile[kind].push(AutoInternship.blank[kind]());
    renderList(kind);
    const first = $('input, textarea', entryNode(kind, profile[kind].length - 1));
    if (first) first.focus();
    edited();
    return;
  }
  const action = e.target.closest('[data-action]');
  if (!action) return;
  const entry = action.closest('[data-index]');
  const kind = entry.parentElement.dataset.list;
  const i = Number(entry.dataset.index);
  if (action.dataset.action === 'remove') removeEntry(kind, i);
  else if (action.dataset.action === 'up' && i > 0) moveUp(kind, i);
});

// Focus stays with the entry you moved: on its Move up button, or on the entry once it's first.
function moveUp(kind, i) {
  const list = profile[kind];
  [list[i - 1], list[i]] = [list[i], list[i - 1]];
  renderList(kind);
  const moved = entryNode(kind, i - 1);
  const up = $('[data-action="up"]', moved);
  (up && !up.hidden ? up : moved).focus();
  edited();
}

// Remove takes the entry out at once, and offers Undo below the list for a few seconds. Focus goes to the entry
// that took its place, or the one before, or the Add button.
function removeEntry(kind, i) {
  const name = entryName(kind, i);
  const [item] = profile[kind].splice(i, 1);
  renderList(kind);
  const entries = $(`[data-list="${kind}"]`).children;
  (entries[i] || entries[i - 1] || $(`[data-add="${kind}"]`)).focus();
  offerUndo(kind, { item, index: i, name });
  edited();
}

function offerUndo(kind, removed) {
  clearUndo(kind); // a second Remove makes the first one final
  undos[kind] = { ...removed, timer: setTimeout(() => expireUndo(kind), UNDO_MS) };
  $(`[data-undo="${kind}"]`).append(make('span', null, `Removed ${removed.name}.`),
    button('Undo', () => undoRemove(kind), `Undo: put back ${removed.name}`));
}

function clearUndo(kind) {
  const u = undos[kind];
  if (u) clearTimeout(u.timer);
  delete undos[kind];
  $(`[data-undo="${kind}"]`).textContent = '';
}

function expireUndo(kind) {
  const hadFocus = $(`[data-undo="${kind}"]`).contains(document.activeElement);
  clearUndo(kind);
  if (hadFocus) $(`[data-add="${kind}"]`).focus();
}

function undoRemove(kind) {
  const u = undos[kind];
  if (!u) return;
  clearUndo(kind);
  const at = Math.min(u.index, profile[kind].length);
  profile[kind].splice(at, 0, u.item);
  renderList(kind);
  entryNode(kind, at).focus();
  edited();
}

// The Undo waits while the mouse or keyboard is on it, so it doesn't vanish as you reach for it.
$$('[data-undo]').forEach((note) => {
  const kind = note.dataset.undo;
  const pause = () => { if (undos[kind]) clearTimeout(undos[kind].timer); };
  const resume = () => {
    const u = undos[kind];
    if (!u || note.matches(':hover') || note.contains(document.activeElement)) return;
    clearTimeout(u.timer);
    u.timer = setTimeout(() => expireUndo(kind), UNDO_MS);
  };
  note.addEventListener('mouseenter', pause);
  note.addEventListener('focusin', pause);
  note.addEventListener('mouseleave', resume);
  note.addEventListener('focusout', () => setTimeout(resume, 0));
});

/* ---------- Resume ---------- */

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

async function renderResume() {
  const { resume } = await chrome.storage.local.get('resume');
  hasResume = !!resume;
  const info = $('#resumeInfo');
  info.textContent = '';
  if (resume) {
    info.append(make('span', 'file-name', resume.name), make('span', 'file-meta', `  ${AutoInternship.prettyBytes(resume.size || 0)}`));
    $('#resumePick').textContent = 'Replace file';
  } else {
    info.append(make('span', 'file-meta', 'No resume attached yet.'));
    $('#resumePick').textContent = 'Choose file';
  }
  $('#resumeRemove').hidden = !resume;
  renderMarks();
}

function resumeError(text) {
  $('#resumeError').textContent = text;
  $('#resumeError').hidden = !text;
}

$('#resumePick').addEventListener('click', () => $('#resumeFile').click());

$('#resumeFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  resumeError('');
  if (file.size > MAX_RESUME) {
    resumeError(`${file.name} is ${AutoInternship.prettyBytes(file.size)}. Use a file under 4 MB, such as a PDF export without large images.`);
    return;
  }
  try {
    const data = await fileToBase64(file);
    await chrome.storage.local.set({ resume: { name: file.name, type: file.type, size: file.size, data } });
    renderResume();
  } catch (err) {
    resumeError(`Couldn’t save ${file.name}: ${err.message}`);
  }
});

$('#resumeRemove').addEventListener('click', async () => {
  await chrome.storage.local.remove('resume');
  await renderResume();
  $('#resumePick').focus(); // Remove is gone now
});

/* ---------- Fill button ---------- */

// Whether bridge.js shows the "Fill with AutoInternship" button on application pages. It's a setting of
// this browser, not part of your profile, so it's stored separately and isn't in the backup. On by default.
function renderFillButton() {
  $('#fillButton').checked = settings.fillButton !== false;
}

$('#fillButton').addEventListener('change', async (e) => {
  settings = { ...settings, fillButton: e.target.checked };
  try {
    await chrome.storage.local.set({ settings });
    setStatus('saved', 'Saved');
  } catch (err) {
    setStatus('failed', 'Couldn’t save your changes.', String((err && err.message) || err));
  }
});

/* ---------- Restore from backup ---------- */

// A restore can start at the top of an empty page or in the Backup section; what it says goes beside the button
// that started it.
let restoreFrom = 'backup';
const restoreButton = () => (restoreFrom === 'intro' ? $('#importPickIntro') : $('#importPick'));

function restoreNote(parts, isError) {
  const note = restoreFrom === 'intro' ? $('#introNote') : $('#importNote');
  note.textContent = '';
  note.classList.toggle('error', !!isError);
  note.append(...parts);
  renderIntro();
}

function dropRestoreUndo() {
  if (!restoreUndo) return;
  restoreUndo = null;
  $$('#importNote button, #introNote button').forEach((b) => b.remove());
}

$('#importPick').addEventListener('click', () => { restoreFrom = 'backup'; $('#importJson').click(); });
$('#importPickIntro').addEventListener('click', () => { restoreFrom = 'intro'; $('#importJson').click(); });

$('#importJson').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let next;
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('not a profile');
    next = normalize(data);
  } catch (_) {
    restoreNote([`${file.name} isn’t an AutoInternship backup. Choose the profile.json you downloaded from this page.`], true);
    return;
  }
  const before = { profile: JSON.parse(JSON.stringify(profile)), downloadedAt: settings.downloadedAt, profileChangedAt: settings.profileChangedAt };
  // The file is profile.json as Claude has it, so right after a restore the two match.
  const now = Date.now();
  if (!(await replaceProfile(next, { ...settings, downloadedAt: now, profileChangedAt: now }))) {
    restoreNote([`Couldn’t save the profile from ${file.name}.`, button('Try again', save)], true);
    return;
  }
  restoreUndo = before;
  restoreNote([`Restored from ${file.name}.`, button('Undo', undoRestore, `Undo the restore from ${file.name}`)]);
});

async function undoRestore() {
  const u = restoreUndo;
  if (!u) return;
  restoreUndo = null;
  const next = { ...settings };
  for (const k of ['downloadedAt', 'profileChangedAt']) { if (u[k] == null) delete next[k]; else next[k] = u[k]; }
  const ok = await replaceProfile(u.profile, next);
  restoreNote([ok ? 'Put back the profile you had before the restore.' : 'Couldn’t put back the profile you had before.'], !ok);
  restoreButton().focus(); // the Undo button is gone
}

/* ---------- Changes from another tab ---------- */

// Two profile pages open at once: each shows what the other saves, instead of overwriting it with an old copy
// on its next save. Focus and the cursor stay where they were.
function keepFocus(fn) {
  const a = document.activeElement;
  let find = null;
  if (a && a.dataset && a.dataset.key) {
    find = () => $(`[data-key="${a.dataset.key}"]`);
  } else if (a && a.dataset && a.dataset.field) {
    const entry = a.closest('[data-index]');
    const where = `[data-list="${entry.parentElement.dataset.list}"] > [data-index="${entry.dataset.index}"] [data-field="${a.dataset.field}"]`;
    find = () => $(where);
  }
  let sel = null;
  try { sel = a && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null; } catch (_) { /* no cursor */ }
  fn();
  const b = find && find();
  if (!b) return;
  if (b !== document.activeElement) b.focus({ preventScroll: true });
  try { if (sel) b.setSelectionRange(...sel); } catch (_) { /* no cursor */ }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area && area !== 'local') return;
  if (changes.settings) {
    settings = changes.settings.newValue || {};
    renderFillButton();
    renderFreshness();
  }
  if (changes.resume) renderResume();
  if (changes.profile) {
    const value = changes.profile.newValue;
    if (ownWrites.delete(same(value))) return; // this page's own save
    clearTimeout(saveTimer);
    saveTimer = null;
    LISTS.forEach(clearUndo);
    dropRestoreUndo();
    keepFocus(() => { profile = normalize(value); renderAll(); });
    renderFreshness();
    setStatus('saved', 'Updated from another tab');
  }
});

/* ---------- Start ---------- */

(async () => {
  const stored = await chrome.storage.local.get(['profile', 'settings']);
  settings = stored.settings || {};
  profile = normalize(stored.profile);
  renderAll();
  renderFillButton();
  renderFreshness();
  trackSections();
  renderResume();
})();
