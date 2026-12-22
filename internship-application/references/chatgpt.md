# Running on ChatGPT

Read this only if you are ChatGPT or Codex, not Claude. The rest of the skill was written for Claude; this file lists what changes. Everything else applies as written, and where this file and another disagree, this file wins.

## Setup

- Work in the ChatGPT desktop app or Codex, in a chat that can run commands and reach the user's job-search folder. Without that (web chat), tell the user once that this skill needs the desktop app, and stop.
- The browser is the user's Google Chrome, through your browser tool. The user only asks to apply: choose Chrome yourself (it has the AutoInternship extension and their sign-ins). If you can't reach it, tell the user once: "I can't reach Chrome. In ChatGPT's settings, under Computer Use, turn Chrome on, then start a new chat with access to your computer (or pick Chrome in its @ menu). Meanwhile I'll tailor the resumes and leave the forms." Then do everything but the forms, and log each application as `Needs you` with next step "fill the form".
- Use the browser only for forms and for postings the scripts can't read (`error`, `ok: false`, `network_blocked`). Get postings with fetch_posting.py and job lists with find_internships.py, as SKILL.md says, even when the user names Chrome.
- The scripts are in the `scripts/` folder beside this skill's SKILL.md. Run them by their full path, and pass the user's folders and files as full paths. If `python` fails, try `py -3`, then any other Python 3 on the computer; use one that has openpyxl and pypdf, or run `pip install openpyxl pypdf` for it. An Overleaf master also needs Tectonic (overleaf.md).
- Scratch space: your temp folder, or `<job-search folder>/_scratch/` when you can't write there.
- Network: find_internships.py and fetch_posting.py download job lists and postings, and `pip install` and Tectonic's first build download too. Ask for network access when a command needs it. If the scripts still can't connect, pass their `hint` to the user once and read postings in the browser.
- "Your file-reading tool, not cat" means: read the whole file, never head, tail, sed or a part of it. "The Write and Edit tools" means your file-editing tool, never a shell command, heredoc or script.
- **Permission questions: two per batch.** ChatGPT's browser rules make you confirm before you type the user's details into an employer's form and right before you submit a job application, even when the user said auto. Ask exactly twice, each time once for every application together:
  1. Before the first form is filled: every employer and what goes to each (profile details, tailored resume, cover letter, answers from the profile and resume). Word it from this list and the tailoring replies; never open or read a form to see its fields. A yes covers typing and attaching on every form of the batch.
  2. In Submit mode, right before Submit, once every form is filled and checked or waiting on the user: every application whose check passed, with any certification, agreement or attestation its Submit signs. On a yes, click Submit on each.

  Ask nothing else about permission: no question per form, per upload or per certification. Only something the user wasn't shown in these two (a new employer, a charge) gets its own question. The mode (SKILL.md, "Modes") still decides consent boxes, signatures and Submit. A filling or check subagent never asks: its prompt's "The user said" line carries the user's answers.
- Before you ask the user anything, read all of profile.json and check the question against every `savedAnswers` entry's `match` by meaning, not by exact words: "When did you finish high school?" takes a saved "high school graduation year" (when the box takes a year or text), and "Are you in other hiring processes or holding offers?" takes a saved "currently have any offers". Ask only what nothing there answers (filling.md, "How to answer").
- Never ask the user to choose between profile.json and a value the site prefilled or parsed from the resume: put the profile's value.
- Work authorization and sponsorship answers come only from profile.json (filling.md, "Check the profile" and "Sponsorship"): the matching field or saved answer decides, even when your own reading of visa rules disagrees. Never look them up on the web, and never have a subagent change one.
- When ChatGPT's automatic review blocks an action (an upload, a changed field, an answer worked out from the resume, Submit), don't ask the user about it then: leave that item, go on with the rest (nothing replaces it: "Replacing postings"), and list each blocked item in the batch's one hand-off or report, with this line once: "ChatGPT's automatic review blocked these. Next time, say what may be shared when you ask, for example: Apply to 6 jobs and submit, auto. You can share my tailored resumes, cover letters, contact details and profile answers with each employer, and answer their questions from my profile and resume."
- **Graduation requirements** (Submit mode only). SKILL.md's "Class year and graduation window never stop an application" gives way here, because ChatGPT's automatic review blocks the Submit: a posting that requires a graduation date or class standing the profile's `expectedGraduation` and `classStanding` don't meet ("graduating within one year", "rising senior", "graduating by June 2027") is a skip. A stated preference doesn't count. A tailoring subagent replies `Eligibility: skip: requires <the posting's words>`; you log it `Skipped` and refill ("Replacing postings"); a filler that finds it stops as for a posting that rules the user out. In Review and Fill all, SKILL.md's rule stands.

## Keeping usage down

- Let each command run to the end. Never set `yield_time_ms` below its default on `exec`, `exec_command` or `wait`, and never poll a running command with short waits: a script can take a few minutes.
- Read each file whole and once, in an `exec` call of its own that starts with `// @exec: {"max_output_tokens": 20000}`, with `max_output_tokens: 20000` on the command inside too, so it isn't cut short and read again.
- Read only the files your task names. The main chat of a batch reads SKILL.md, batch.md, this file and, in Submit mode, submitting.md; never filling.md, tailoring.md, overleaf.md or a script's code, unless this file has you tailor or fill here (no spawn_agent tool, a NO BROWSER reply). A subagent reads this file, the files its prompt names and, for browser work, the control-chrome skill; never batch.md.
- A subagent never uses `send_message`: its final answer is its only reply.
- In a batch, call `wait_agent` with `timeout_ms: 1800000`: it returns as soon as a subagent replies.
- Never call the browser just to see whether the user has acted (signed in, cleared a CAPTCHA, sent an application): their next message says so. While subagents run, wait for them with `wait_agent`; when only the user's part is left, end your turn with your message to them. Look at such a tab only after the user says they're done, or once before the report.

## Browser

- Use the ChatGPT extension in the user's Google Chrome, in the Chrome profile that has the AutoInternship extension. Not the built-in browser: it can't attach files or use the Fill button.
- When ChatGPT asks to use a job site, the user picks **Allow for this site**. Say so once, in the first sign-in or hand-off message.
- Attaching files needs **Allow access to file URLs** turned on for the ChatGPT extension (Chrome's extensions page, **Details**). If an upload fails, tell the user that once, then hand files over as filling.md's "Attaching files" says.
- Your browser tool runs JavaScript with a `tab` object. Use `tab.playwright` (locators: `getByRole`, `getByLabel`, `getByText`, `locator`, `frameLocator`; `domSnapshot()`; the read-only `evaluate()`) and `tab.dom_cua` (`get_visible_dom()` node IDs). Never use `tab.cua`: it clicks by screen position.
- Do a step's actions in one call where you can: fill several fields, then read them back.

**The Fill button first.** On every form page and step, before you fill anything by hand, click the button named "Fill with AutoInternship" (`getByRole('button', { name: 'Fill with AutoInternship' })`), wait 10 seconds, then read the text of the element with id `autointernship-report-copy` (with `evaluate()` or `domSnapshot()`). It starts "AutoInternship report:"; while it says it's still filling, wait 5 seconds and read again. Then work through its Left list as filling.md says ("With the Fill button"). If the loaded page has no such button, or no report shows 15 seconds after the click, fill that form without it (filling.md, "Without it"); if that happens on every form, tell the user once.

filling.md, submitting.md and batch.md name Claude in Chrome's tools. Use these instead:

- "The browser tools (claude-in-chrome) may be deferred ... reply only NO BROWSER" (filling and check prompts): your browser tool is `tools.mcp__node_repl__js`, called inside `exec`, even when your tool list doesn't show it (`ALL_TOOLS` has it). Connect to Chrome as the Chrome plugin's control-chrome skill says. Reply NO BROWSER only when that call fails.
- `find`, `read_page`: a locator (`getByRole`, `getByLabel`, `getByText`), `domSnapshot()`, or `tab.dom_cua.get_visible_dom()`.
- `get_page_text`: `domSnapshot()`, or `document.body.innerText` through `evaluate()`.
- `form_input`: the locator's `fill()`, `selectOption()` or `check()`. Before changing a box that has text, read its value; afterwards, read it back. If `check()` fails on a checkbox, click its label.
- Clicking "by reference": the locator's `click()`, or `tab.dom_cua.click()` on a node ID from `get_visible_dom()`.
- `file_upload`: start `waitForEvent('filechooser')`, click the upload button or file box (Attach, Upload, "Resume file (AutoInternship)"), then call `setFiles()` on the chooser with the file's full path. Then check that the file's name shows on the form.
- `javascript_tool`: `evaluate()` is read-only, so skip steps that change the page with JavaScript (the "Site message boxes" line). If a tab stops answering after an upload or click, hand it over as that section says.
- `scroll_to`: not needed; locator actions scroll to the element.
- `browser_batch`: several actions in one call.
- `tabs_create_mcp`: `chrome.tabs.new()`; in a batch, put the new tab in the batch's tab group right away ("One tab group" below).
- `navigate` with `back`: go back one page in the same tab.
- Screenshots: `tab.screenshot()`, within filling.md's limits.
- Claude's tab group (`tabs_context_mcp`, the blank first tab, "tab group lost"): in a batch, "One tab group" and "Making the tab group" below replace it; outside a batch, keep each application in its own tab. Never close an application's tab.

**Keeping tabs open.** Here `chrome` is your browser object for Chrome. A tab you opened with `chrome.tabs.new()` closes by itself when your turn ends (a subagent's, when it replies) unless you mark it: before that, call `markHandoff()` on each tab you opened. A tab you took over with `chrome.user.claimTab()` stays open without a mark. Never call `markDeliverable()`: it takes the tab out of its group.

**One tab group** (subagents in a batch). The user asks for all of a batch's tabs in one tab group. Your prompt gives the batch's browser session name, tab group and window. If you name the browser session, use that name. Right after each `chrome.tabs.new()`, put the tab in the group:

```js
const m = await chrome.capabilities.get("management");
await m.tabs.group({ groupId: GROUP, tabIds: [Number(tab.id)] });
```

If it says the tab is in another window, first call `await m.tabs.move(Number(tab.id), { windowId: WINDOW, index: -1 })`. If it's still refused, carry on in your own tab without retrying. To work in a tab an earlier subagent used ("continue in tab <id>", or the tab a check prompt names), take it over: `const tab = await chrome.user.claimTab((await chrome.user.openTabs()).find(t => t.id === "<id>"));`, then put it in the group the same way. If that says the tab is part of another browser session, open a new tab of your own (grouped as above) at the address your prompt or application-record.md gives, and continue there.

## Batch runs

This skill explicitly asks for sub-agents. Every batch (a request for 2 or more jobs, work through jobs.txt, or several links) runs on subagents, and `spawn_agent` is the subagent tool batch.md means by "Task or Agent". The main chat reads all of batch.md before it starts. You never tailor, fill or check a form yourself: only a NO BROWSER reply as "Filling and checks" describes, or having no spawn_agent tool at all, changes that.

Follow batch.md with these changes:

- **Starting subagents.** Send batch.md's tailoring, filling and check prompts as written: fill in their `<...>` parts and add the lines this file names, nothing else. Never write a prompt of your own, shorten one, or ask a subagent to check whether a posting or form is open. Pass `fork_turns: "none"` to spawn_agent for every one of them: batch.md's prompts carry all they need. When the user's request (or AGENTS.md) asks for models, set spawn_agent's `model` on every one of those calls: for "the newest Sol model for tailoring and the newest Terra model for filling and checks", tailoring subagents get the newest Sol that `list_agent_models` lists, filling and check subagents the newest Terra (in place of batch.md's `sonnet`), with `reasoning_effort: "medium"`. When the user named no model, leave `model` out.
- **At most 3 at once.** Run no more than 3 subagents at a time. Each subagent's reply reaches you when it finishes: then start the next one batch.md's order allows (the first form alone, then the others, each sign-in site's once the user has signed in). When spawn_agent fails with "agent thread limit reached", wait for one to finish (`wait_agent`), then start it again. That error never means you work without subagents: never tailor, fill, check or read a form in this chat because of it, and never give a subagent a second task (`followup_task`, `send_message`). Only a NO BROWSER reply as "Filling and checks" describes lets you fill forms here.
- **Replacing postings.** Refill only for batch.md's drop-outs (step 1, "Refill"): you judge a posting out, its tailoring reply says `Eligibility: skip`, or its first filler stops because the posting is closed or rules the user out. Nothing else is a drop-out, and nothing replaces it: a Submit that ChatGPT's automatic review blocks, a CAPTCHA, a sign-in wait, a failed check or any other `Needs you` goes in the hand-off or report. Each `--refill` asks for exactly the number missing, counting those postings as still going.
- **Making the tab group** (main chat only; subagents skip this). The user asks for all of the batch's tabs in one Chrome tab group. Make it first, before you start any subagent, so every prompt can carry its group and window:

  ```js
  await chrome.nameSession("📋 AutoInternship batch");
  const anchor = await chrome.tabs.new();
  const m = await chrome.capabilities.get("management");
  const { groupId, windowId } = await m.tabs.get(Number(anchor.id));
  ```

  That tab holds the group: leave it blank and open, and never give it to a subagent. Open sign-in tabs with `chrome.tabs.new()` too, so they join the group. Before each message that ends your turn, mark your tabs ("Keeping tabs open"). If the group is gone (all its tabs closed), make a new one the same way before starting more subagents.
- **Gathering stray tabs** (main chat only). Before each message to the user (a permission question, a sign-in message, the hand-off, the report), move every tab this batch's subagent replies named that isn't in your group into it, in the same call as your other browser work there. Move no other tab. If it's refused, leave it.

  ```js
  for (const id of [/* tab ids from this batch's subagent replies */]) {
    const t = await m.tabs.get(Number(id)).catch(() => null);
    if (t && t.groupId !== groupId) await m.tabs.group({ groupId, tabIds: [t.id] }).catch(() => {});
  }
  ```
- **Handing tabs over.** A subagent can't use a tab you opened. The first form on a site with a sign-in tab gets `Tab: open a new tab of your own: the user signed in to this site in another tab`, not "continue in tab <id>". Right before starting that filler, close the sign-in tab with `tab.close()` when it's past its sign-in page (the sign-in carries over to the filler's tab), so each application keeps one tab, as in Claude's batch; still on the sign-in page, leave it open. Close no other tab of the batch. A tab an earlier subagent used is handed on with "continue in tab <id>", as batch.md says. Read tab addresses with `chrome.user.openTabs()`; to click Submit (step 7), take the tab over first with `chrome.user.claimTab()` ("One tab group").
- **Tailoring** (step 2): one subagent per posting with the tailoring prompt; only when you have no spawn_agent tool at all, tailor each one here. Swap the prompt's tool names as above, and add the filling prompts' two lines (below) to every tailoring prompt; in Submit mode, also add "Submit mode: a graduation date or class standing the posting requires and the user doesn't meet is a skip (chatgpt.md, "Graduation requirements")." In place of batch.md's "Unread picks", a pick with `ok: false` is read by its tailoring subagent, which can't use a tab you opened. Its Posting line is: "<link (the pick's apply_url when it has one)>: open it in a new tab of your own, read it, then close that tab with tab.close()". Its site's sign-in tab opens once it replies `Eligibility: ok`. A tailoring subagent with a posting file uses no browser and no web search. Never open a posting yourself, and never open a posting or application page to check it: judge picks from the fetch's files and the subagents' replies. Your browser work is only what batch.md lists (the tab group, sign-in tabs, Submit).
- **Filling and checks** (steps 4, 6 and 7): use batch.md's filling and check prompts, with these two lines added after their first line: "You run on ChatGPT: read <skill>/references/chatgpt.md first, and use its browser tools wherever this prompt names Claude's. Your browser tool is tools.mcp__node_repl__js inside exec, even when your tool list doesn't show it; reply NO BROWSER only when calling it fails. Read each file in an exec call of its own that starts with // @exec: {"max_output_tokens": 20000}. Run Python as <the full path of the Python you ran the scripts with>. A CAPTCHA on the form never stops filling: fill everything else first (submitting.md, "CAPTCHAs on a form")." and "Browser session: <the name you gave it>. The user asks for all of the batch's tabs in one tab group: <groupId> in window <windowId>. Take over any tab an earlier subagent used, put each tab you open or take over in it right away, and markHandoff() each tab you opened before you reply (chatgpt.md, "One tab group")." When the user said what may be shared or submitted, copy their words, unchanged, into each prompt as a line after `Mode:` ("The user said: ..."). Pass tabs by the id `chrome.tabs` gives, with their address. If a filling subagent on Terra replies NO BROWSER, start that form once more with the same prompt on the newest Sol. Only when a filler on Sol or on the chat's model replies NO BROWSER, fill the rest here, one after another, as "Without subagents" says.
- Only you click Submit (batch.md step 7), after permission question 2 ("Setup"). Lines about SendMessage, wakeups and the advisor don't apply.
