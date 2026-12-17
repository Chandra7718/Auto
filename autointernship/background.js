/* Keyboard shortcut, first-run setup, and fills started from the Fill button on the page (bridge.js). */
importScripts('runner.js');

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.runtime.openOptionsPage();
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'fill-page' || !tab || tab.id == null) return;
  try {
    badgeFor(tab.id, await runFill(tab.id));
  } catch (_) {
    badge(tab.id, '!', BADGE.error);
  }
});

// The Fill button (bridge.js) can't inject autofill.js itself, so it asks here after a real click.
// Only AutoInternship's own scripts can send this message; web pages can't. It fills only the frame
// that asked, and never attaches the stored resume, because Claude attaches one tailored to each job.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'autointernship:fill' || !sender.tab) return false;
  (async () => {
    const { settings } = await chrome.storage.local.get('settings');
    if (settings && settings.fillButton === false) return reply({ ok: false, error: 'The Fill button is turned off on the AutoInternship profile page.' });
    const r = await runFill(sender.tab.id, { frameId: sender.frameId, skipResume: true });
    badgeFor(sender.tab.id, r);
    reply({ ok: true, ...r });
  })().catch((err) => reply({ ok: false, error: String((err && err.message) || err) }));
  return true; // the reply comes later
});

// An iCIMS form shown in a frame (bridge.js, "Open this form on its own page") asks for a link to it on the
// page at the top of the tab. The address is the one Chrome reports for that frame, never one the page
// supplies, and only an iCIMS form page's or job-portal step's. A portal step's address loses in_iframe=1
// (iCIMS sends a page carrying it back into the frame) and gains the plain mobile view, which keeps the whole
// visit unframed. The reply says whether the page at the top showed the link.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'autointernship:framed-form' || !sender.tab || !sender.frameId) return false;
  let url;
  try { url = new URL(sender.url); } catch (_) { return false; }
  const forms = url.pathname.startsWith('/forms');
  const portal = /^\/jobs\/\d+\//.test(url.pathname);
  if (url.protocol !== 'https:' || !/\.icims\.com$/.test(url.hostname) || !(forms || portal)) return false;
  if (portal) {
    url.searchParams.delete('in_iframe');
    url.searchParams.set('mobile', 'true');
    url.searchParams.set('needsRedirect', 'false');
  }
  chrome.tabs.sendMessage(sender.tab.id, { type: 'autointernship:open-frame', url: url.href }, { frameId: 0 })
    .then((r) => reply({ ok: !!(r && r.ok) }), () => reply({ ok: false }));
  return true; // the reply comes later
});

// The toolbar badge after a fill, in the marks' colors: how many fields are left, in amber, when some are (after
// the shortcut, which shows no report, that's the number to act on), otherwise how many were filled, in green.
// Errors are red, so a "!" can't pass for a count.
const BADGE = { filled: '#1E7B4E', left: '#9A5D08', error: '#A3261B' };

function badgeFor(tabId, r) {
  if (r.left > 0) badge(tabId, String(r.left), BADGE.left);
  else badge(tabId, String(r.filled), BADGE.filled);
}

function badge(tabId, text, color) {
  chrome.action.setBadgeBackgroundColor({ tabId, color });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ tabId, color: '#FFFFFF' });
  chrome.action.setBadgeText({ tabId, text });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }), 6000);
}
