<p align="center">
  <img src="autointernship/icons/icon128.png" width="88" alt="">
</p>
<h1 align="center">AutoInternshipClaude</h1>
<p align="center">Apply to internships with Claude: a tailored resume for every posting, the form filled for you, every application tracked.</p>

Two Claude skills and a Chrome extension for internship applications. They find postings, tailor a one-page resume to each one, fill the form and track every application. By default you review and click submit yourself. You can also ask Claude to fill everything (consent boxes and signature included), or to submit for you. It's cheap and fast enough for 400 applications in 4 days.

| Part | What it does |
|---|---|
| [`internship-application`](internship-application/) | Finds internships from the [SimplifyJobs](https://github.com/SimplifyJobs/Summer2027-Internships) speedyapply ([software](https://github.com/speedyapply/2027-SWE-College-Jobs), [AI/ML](https://github.com/speedyapply/2027-AI-College-Jobs)) and [vanshb03](https://github.com/vanshb03/Summer2027-Internships) lists, tailors and fact-checks your resume (Overleaf or Word), writes a cover letter wherever the form has a place for one, fills the application and records what it entered. |
| [`internship-tracker`](internship-tracker/) | Keeps `tracker.xlsx` up to date with statuses, follow-ups and interview prep. |
| [`autointernship`](autointernship/) | The AutoInternship Chrome extension. Fills the predictable fields (name, contact details, school, links, yes-or-no questions, dropdowns, self-identification answers you chose) from your saved profile, instantly and without using Claude. Claude finishes the rest. |

It submits only when you ask it to, and never uses LinkedIn, never types passwords, never adds anything to your resume that isn't in your master copy, and never deletes files.

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/how-it-works-dark.png">
  <img src=".github/readme/how-it-works.png" width="880" alt="Six steps: 1 Find and 2 Pick and screen run in Python; 3 Tailor runs in Claude; 4 Fill is the extension plus Claude; 5 Review and submit is you; 6 Record runs in Claude">
</picture>

## What you need

- A paid Claude plan (Pro or higher). Skills, Cowork and Claude in Chrome all need one. ChatGPT works too, in beta (it may have bugs): see [Using ChatGPT instead](#using-chatgpt-instead).
- The [Claude desktop app](https://claude.com/download) and Google Chrome.
- Your resume, in Overleaf or as a Word file.

## Install

1. **Add the two skills.** Download [internship-application.zip](https://github.com/pqthangv/AutoInternshipClaude/releases/latest/download/internship-application.zip) and [internship-tracker.zip](https://github.com/pqthangv/AutoInternshipClaude/releases/latest/download/internship-tracker.zip) from the latest release. In Claude, open **Customize → Skills** and upload both ZIPs as they are. If there's no upload option, turn on code execution in **Settings → Capabilities** ([help](https://support.claude.com/en/articles/12512180-use-skills-in-claude)).
2. **Add the AutoInternship extension.** Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/autointernship/cdfkbdkmandhnmaejaknimdhepipbpin). Its profile page opens: fill it in once. See [its README](autointernship/README.md) for more.
3. **Add Claude in Chrome.** Install it from the Chrome Web Store and sign in ([help](https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome)). It lets Claude work in your browser and press the extension's Fill button.

**Updating:** each [release](https://github.com/pqthangv/AutoInternshipClaude/releases) says what changed (all versions: [CHANGELOG.md](CHANGELOG.md)). The extension updates itself; for the skills, download the two ZIPs again and upload them in place of the old ones.

## Start applying

1. Make a folder for your job search with a folder named `resume` inside. Put your resume there: either your Overleaf project downloaded as **Source** (a .zip from Overleaf's menu) and unzipped, or your Word `.docx`.
2. Optional: add `profile.json` (your standard answers; use **Download backup** on the extension's profile page) and `jobs.txt` (posting links, one per line). Without `profile.json`, Claude makes one and asks only what your resume doesn't say.
3. Open the Claude desktop app, go to **Cowork** and choose your job-search folder ([help](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork)).
4. Ask Claude to apply: see [Your first batch](#your-first-batch).

In a batch, Claude tailors all the resumes at once and fills all the forms at the same time. It takes jobs from the top of `jobs.txt`, which it keeps sorted with the best-known companies first (a posting that closes within 3 days goes ahead). It applies to at most two roles per company in a day, so recruiters don't see a flood of applications from you; the rest wait in `jobs.txt`. To apply only to some kinds of roles (software, data, ...) or to skip companies, fill in those two boxes on the extension's profile page, or tell Claude.

Claude adds `Applications/` (one folder per application) and `tracker.xlsx` to your folder.

## Your first batch

Use **Opus 5.5 with medium effort** (Claude Code: `/model`, then `/effort medium`). Then ask:

> Apply to 6 jobs fill all

Claude tailors a resume for each of the next 6 postings in `jobs.txt`, fills every form and stops before Submit. You check each one and submit it.

Other requests: "Apply to 6 jobs" (leaves agreement boxes to you), "Apply to 6 jobs and submit", "Find data internships in CA".

Add **auto** to skip the check-in after tailoring, where Claude shows each resume's changes and waits for your OK: "Apply to 6 jobs fill all auto". With "submit auto", Claude submits without stopping, and skips postings you've already applied to instead of asking. Use it once you trust the results.

## Using Claude Code instead

The skills you uploaded to the Claude app already work in its **Code** tab. For the command line, unzip both skill ZIPs into `~/.claude/skills/`, so that `~/.claude/skills/internship-application/SKILL.md` and `~/.claude/skills/internship-tracker/SKILL.md` exist (on Windows, **Extract All** adds a folder of its own: pick `skills` as the destination). Then install Python 3 with `pip install openpyxl pypdf`, and [Tectonic](https://tectonic-typesetting.github.io/) so Claude can build Overleaf resumes itself. Tectonic is one file: put it on your PATH and restart Claude. Without it, you compile resumes in Overleaf. Poppler (better PDF checks) is optional.

In auto mode, Claude Code's safety check can block Claude from ticking agreement boxes or entering your profile on job sites. To allow it, add an `autoMode` rule to `~/.claude/settings.json` ([how](https://code.claude.com/docs/en/auto-mode-config)). Claude can't add the rule for you: auto mode doesn't let it loosen its own permissions.

## Using ChatGPT instead

**Beta: it may have bugs.** The skills were written for Claude, and Claude is still the best-tested way to use them. For ChatGPT you need a paid plan (Plus or higher), a Windows or Mac computer and Google Chrome. Report problems in [Issues](https://github.com/pqthangv/AutoInternshipClaude/issues).

### Install for ChatGPT

1. **Get the ChatGPT desktop app** from [chatgpt.com/download](https://chatgpt.com/download/) and sign in. Use the new app, not ChatGPT Classic.
2. **Add the two skills.** Download [internship-application.zip](https://github.com/pqthangv/AutoInternshipClaude/releases/latest/download/internship-application.zip) and [internship-tracker.zip](https://github.com/pqthangv/AutoInternshipClaude/releases/latest/download/internship-tracker.zip) with Chrome, so they land in your Downloads folder. Then copy the line for your computer, paste it and press Enter. It puts both skills where ChatGPT finds them.
   - Windows: open **PowerShell** from the Start menu and paste:
     ```
     $s = "$HOME\.agents\skills"; New-Item -ItemType Directory -Force $s | Out-Null; Expand-Archive "$HOME\Downloads\internship-application.zip" $s -Force; Expand-Archive "$HOME\Downloads\internship-tracker.zip" $s -Force
     ```
   - Mac: open **Terminal** (Applications → Utilities) and paste:
     ```
     mkdir -p ~/.agents/skills && unzip -o ~/Downloads/internship-application.zip -d ~/.agents/skills && unzip -o ~/Downloads/internship-tracker.zip -d ~/.agents/skills
     ```
3. **Install Python** from [python.org](https://www.python.org/downloads/). On Windows, tick **Add python.exe to PATH** in the installer. ChatGPT sets up the rest the first time it needs it.
4. **Connect ChatGPT to Chrome.** In the ChatGPT app, open **Settings → Computer Use**, pick **Chrome** and click **Install** to add OpenAI's ChatGPT extension. Then in Chrome, right-click that extension's icon, choose **Manage extension** and turn on **Allow access to file URLs**, so it can attach your resume.
5. **Add the AutoInternship extension** to the same Chrome and fill in its profile page, as in step 2 of [Install](#install).

To update, download the two ZIPs again and repeat step 2.

### Apply with ChatGPT

Set up your job-search folder as in [Start applying](#start-applying). Then, in the ChatGPT app, start a new chat with access to your computer, choose your job-search folder, and ask:

> Apply to 6 jobs fill all. You can share my tailored resumes, contact details and profile answers with each employer, and answer their questions from my profile and resume.

- Keep the second sentence: without it, ChatGPT's safety check stops to ask before each upload and Submit.
- When ChatGPT asks to use the internet or a job site, allow it (**Allow for this site**).
- To use less of your plan, add "Fill the forms on Terra." to your request: a cheaper model fills the forms, as Sonnet does for Claude.
- If ChatGPT says it can't reach Chrome, type `@` in the message box and pick **Chrome**.
- Resume in Overleaf: also install [Tectonic](https://tectonic-typesetting.github.io/), so ChatGPT can make your resume PDF. Without it, you compile the resume in Overleaf.

## Star history

<a href="https://github.com/pqthangv/AutoInternshipClaude/stargazers">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/pqthangv/AutoInternshipClaude/star-chart-images/stars-dark.svg">
    <img alt="Star history chart" src="https://raw.githubusercontent.com/pqthangv/AutoInternshipClaude/star-chart-images/stars.svg">
  </picture>
</a>

## License

[MIT](LICENSE). This is a personal project, not affiliated with or endorsed by Anthropic.
