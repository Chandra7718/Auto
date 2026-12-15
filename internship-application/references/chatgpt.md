# Running on ChatGPT

Read this only if you are ChatGPT or Codex, not Claude. The rest of the skill was written for Claude; this file lists what changes. Everything else applies as written.

## Setup

- Work in the ChatGPT desktop app or Codex, in a chat that can run commands and reach the user's job-search folder. Without that (web chat), tell the user once that this skill needs the desktop app, and stop.
- The browser: the user picks Chrome in the chat's @ menu. When a step needs the browser and you have none, tell the user once: "To fill forms, start a new chat with access to your computer and pick Chrome in the @ menu (for example "@Chrome apply to 6 jobs"). Meanwhile I'll tailor the resumes and leave the forms." Then do everything but the forms, and log each application as `Needs you` with next step "fill the form".
- The scripts are in the `scripts/` folder beside this skill's SKILL.md. Run them by their full path, and pass the user's folders and files as full paths. If `python` isn't found or opens the Microsoft Store, use `py -3`. They need Python 3 with openpyxl and pypdf (`pip install openpyxl pypdf`); an Overleaf master also needs Tectonic (overleaf.md).
- Scratch space: your temp folder, or `<job-search folder>/_scratch/` when you can't write there.
- Network: find_internships.py and fetch_posting.py download job lists and postings, and `pip install` and Tectonic's first build download too. Ask for network access when a command needs it. If the scripts still can't connect, pass their `hint` to the user once and read postings in the browser.
- "Your file-reading tool, not cat" means: read the whole file, never head, tail, sed or a part of it. "The Write and Edit tools" means your file-editing tool, never a shell command, heredoc or script.

## Browser

- Use the ChatGPT extension in the user's Google Chrome, in the Chrome profile that has the AutoInternship extension. Not the built-in browser: it can't attach files or use the Fill button.
- When ChatGPT asks to use a job site, the user picks **Allow for this site**. Say so once, in the first sign-in or hand-off message.
- Attaching files needs **Allow access to file URLs** turned on for the ChatGPT extension (Chrome's extensions page, **Details**). If an upload fails, tell the user that once, then hand files over as filling.md's "Attaching files" says.
- Click **Fill with AutoInternship** as filling.md says. If the page text shows no "AutoInternship report:" 15 seconds later, fill that form without it (filling.md, "Without it"). If that happens on every form, tell the user once.
- filling.md, submitting.md and batch.md name Claude in Chrome's tools. Use your closest tool for each:
  - `find`, `read_page`: find a field or button on the page by its text or label.
  - `get_page_text`: read the page's text.
  - `form_input`: set a field's value. Without one, click the field, press ctrl+a and type.
  - `file_upload`: attach a local file to a file box.
  - `javascript_tool`: run JavaScript in the page. Without it, skip that step.
  - `scroll_to`: scroll an element into view.
  - `browser_batch`: several actions in one call, when your tools allow it.
  - `tabs_create_mcp`: open a new tab.
  - "By reference": by the element your tools pick out, never by screen position.
- Claude's tab group doesn't apply: skip `tabs_context_mcp`, the blank first tab and "tab group lost". Keep each application in its own tab, and never close one.

## Batch runs

Follow batch.md with these changes:

- **Tailoring** (step 2): when you can start subagents, start one per posting with the tailoring prompt, all at once, on your strongest model; else tailor each one here. Swap the prompt's tool names as above. For a pick with `ok: false`, open the posting in a new tab yourself, read it, save its text as `<scratch>/postings/<NN>.md`, and give the subagent that file.
- **Filling and Submit** (steps 4 to 7): no filling or check subagents. Fill each application here, one after another, each in its own tab, as "Without subagents" says, reading filling.md (and submitting.md unless the mode is Review). The filling prompt's lines are rules for you too. Submit as submitting.md says.
- Lines about subagent models, SendMessage, wakeups and the advisor don't apply.
