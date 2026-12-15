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
- The user's request to apply is their go-ahead to type profile.json's details into the form and to attach the tailored resume and cover letter: don't ask before doing either. The mode (SKILL.md, "Modes") still decides consent boxes, signatures and Submit.
- Before you ask the user anything, read all of profile.json and check the question against every `savedAnswers` entry's `match` by meaning, not by exact words: "When did you finish high school?" takes a saved "high school graduation year" (when the box takes a year or text), and "Are you in other hiring processes or holding offers?" takes a saved "currently have any offers". Ask only what nothing there answers (filling.md, "How to answer").

## Browser

- Use the ChatGPT extension in the user's Google Chrome, in the Chrome profile that has the AutoInternship extension. Not the built-in browser: it can't attach files or use the Fill button.
- When ChatGPT asks to use a job site, the user picks **Allow for this site**. Say so once, in the first sign-in or hand-off message.
- Attaching files needs **Allow access to file URLs** turned on for the ChatGPT extension (Chrome's extensions page, **Details**). If an upload fails, tell the user that once, then hand files over as filling.md's "Attaching files" says.
- Your browser tool runs JavaScript with a `tab` object. Use `tab.playwright` (locators: `getByRole`, `getByLabel`, `getByText`, `locator`, `frameLocator`; `domSnapshot()`; the read-only `evaluate()`) and `tab.dom_cua` (`get_visible_dom()` node IDs). Never use `tab.cua`: it clicks by screen position.
- Do a step's actions in one call where you can: fill several fields, then read them back.

**The Fill button first.** On every form page and step, before you fill anything by hand, click the button named "Fill with AutoInternship" (`getByRole('button', { name: 'Fill with AutoInternship' })`), wait 10 seconds, then read the text of the element with id `autointernship-report-copy` (with `evaluate()` or `domSnapshot()`). It starts "AutoInternship report:"; while it says it's still filling, wait 5 seconds and read again. Then work through its Left list as filling.md says ("With the Fill button"). If the loaded page has no such button, or no report shows 15 seconds after the click, fill that form without it (filling.md, "Without it"); if that happens on every form, tell the user once.

filling.md, submitting.md and batch.md name Claude in Chrome's tools. Use these instead:

- `find`, `read_page`: a locator (`getByRole`, `getByLabel`, `getByText`), `domSnapshot()`, or `tab.dom_cua.get_visible_dom()`.
- `get_page_text`: `domSnapshot()`, or `document.body.innerText` through `evaluate()`.
- `form_input`: the locator's `fill()`, `selectOption()` or `check()`. Before changing a box that has text, read its value; afterwards, read it back. If `check()` fails on a checkbox, click its label.
- Clicking "by reference": the locator's `click()`, or `tab.dom_cua.click()` on a node ID from `get_visible_dom()`.
- `file_upload`: start `waitForEvent('filechooser')`, click the upload button or file box (Attach, Upload, "Resume file (AutoInternship)"), then call `setFiles()` on the chooser with the file's full path. Then check that the file's name shows on the form.
- `javascript_tool`: `evaluate()` is read-only, so skip steps that change the page with JavaScript (the "Site message boxes" line). If a tab stops answering after an upload or click, hand it over as that section says.
- `scroll_to`: not needed; locator actions scroll to the element.
- `browser_batch`: several actions in one call.
- `tabs_create_mcp`: a new tab through `chrome.tabs`.
- Screenshots: `tab.screenshot()`, within filling.md's limits.
- Claude's tab group doesn't apply: skip `tabs_context_mcp`, the blank first tab and "tab group lost". Keep each application in its own tab, and never close one.

## Batch runs

Follow batch.md with these changes:

- **Tailoring** (step 2): when you can start subagents, start one per posting with the tailoring prompt, all at once, on your strongest model; else tailor each one here. Swap the prompt's tool names as above. For a pick with `ok: false`, open the posting in a new tab yourself, read it, save its text as `<scratch>/postings/<NN>.md`, and give the subagent that file.
- **Filling and Submit** (steps 4 to 7): no filling or check subagents. Fill each application here, one after another, each in its own tab, as "Without subagents" says, reading filling.md (and submitting.md unless the mode is Review). The filling prompt's lines are rules for you too. Submit as submitting.md says.
- Lines about subagent models, SendMessage, wakeups and the advisor don't apply.
