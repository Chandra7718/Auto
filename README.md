<p align="center">
  <img src="autointernship/icons/icon128.png" width="88" alt="">
</p>
<h1 align="center">AutoInternshipClaude</h1>
<p align="center">Apply to internships with Claude: a tailored resume for every posting, the form filled for you, every application tracked.</p>
<p align="center">
  <a href="https://chromewebstore.google.com/detail/autointernship/cdfkbdkmandhnmaejaknimdhepipbpin"><img alt="Chrome Web Store" src="https://img.shields.io/chrome-web-store/v/cdfkbdkmandhnmaejaknimdhepipbpin?style=flat&logo=googlechrome&logoColor=white&label=Chrome%20Web%20Store"></a>
  <a href="https://github.com/pqthangv/AutoInternshipClaude/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/pqthangv/AutoInternshipClaude?style=flat&logo=github&logoColor=white&label=Release"></a>
  <a href="https://github.com/pqthangv/AutoInternshipClaude/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/pqthangv/AutoInternshipClaude?style=flat&logo=github&logoColor=white&label=Stars"></a>
</p>

Two Claude skills and a Chrome extension that find postings, tailor a one-page resume to each one, fill the form and track every application. You review and submit, or ask Claude to fill everything (consent boxes and signature included) or to submit for you. It's cheap and fast enough for 400 applications in 4 days.

| Part | What it does |
|---|---|
| [`internship-application`](internship-application/) | Finds internships from public lists, tailors and fact-checks your resume (Overleaf or Word), writes a cover letter wherever the form has a place for one, fills the application and records what it entered. |
| [`internship-tracker`](internship-tracker/) | Keeps `tracker.xlsx` up to date with statuses, follow-ups and interview prep. |
| [`autointernship`](autointernship/) | The AutoInternship Chrome extension. Fills the predictable fields (name, contact details, school, links, yes-or-no questions, dropdowns, self-identification answers you chose) from your saved profile, instantly and without using Claude. Claude finishes the rest. |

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
2. Optional: add `profile.json` (your standard answers, including the kinds of roles to apply to and companies to skip; use **Download backup** on the extension's profile page), `jobs.txt` (posting links, one per line) and `transcript.pdf` (attached when a form asks for a transcript). Without `profile.json`, Claude makes one and asks only what your resume doesn't say.
3. Open the Claude desktop app, go to **Cowork** and choose your job-search folder ([help](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork)).
4. Ask Claude to apply (see [Your first batch](#your-first-batch)). It adds `Applications/` (one folder per application) and `tracker.xlsx` to your folder.

## Your first batch

Use **Opus 5.6 with medium effort** (Claude Code: `/model`, then `/effort medium`). Then ask:

> Apply to 6 jobs fill all

Claude tailors a resume for each of the next 6 postings in `jobs.txt`, fills every form and stops before Submit. You check each one and submit it. Other requests:

- "Apply to 6 jobs": leaves agreement boxes to you.
- "Apply to 6 jobs and submit".
- Add **auto** to skip the check-in after tailoring ("Apply to 6 jobs fill all auto"). With "submit auto", Claude submits without stopping and skips postings you've already applied to. Use it once you trust the results.
- "Find data internships in CA".

## Using Claude Code instead

The skills you uploaded already work in the Claude app's **Code** tab. For the command line, unzip both skill ZIPs into `~/.claude/skills/` (on Windows, **Extract All** adds a folder of its own: pick `skills` as the destination) and install Python 3 with `pip install openpyxl pypdf`. For Overleaf resumes, also put [Tectonic](https://tectonic-typesetting.github.io/) on your PATH; without it, you compile resumes in Overleaf.

In Claude Code's auto mode, its safety check can block Claude from ticking agreement boxes or entering your profile on job sites. To allow it, add an `autoMode` rule to `~/.claude/settings.json` ([how](https://code.claude.com/docs/en/auto-mode-config)). Claude can't add the rule for you.

## Using ChatGPT instead

**Beta: it may have bugs.** The skills were written for Claude, which is still the best-tested way to use them. You need a paid ChatGPT plan (Plus or higher), a Windows or Mac computer and Google Chrome. Report problems in [Issues](https://github.com/pqthangv/AutoInternshipClaude/issues).

### Install for ChatGPT

1. **Get the [ChatGPT desktop app](https://chatgpt.com/download/)** (the new app, not ChatGPT Classic) and sign in.
2. **Add the two skills**, either way:

   **Ask ChatGPT (easiest).** Start a new chat with access to your computer and paste this. When it asks for permission, allow it.

   > Install two skills for me. Download internship-application.zip and internship-tracker.zip from https://github.com/pqthangv/AutoInternshipClaude/releases/latest and unzip both into the .agents/skills folder in my home folder. Replace older copies if they're there.

   **Or do it yourself.** Download [internship-application.zip](https://github.com/pqthangv/AutoInternshipClaude/releases/latest/download/internship-application.zip) and [internship-tracker.zip](https://github.com/pqthangv/AutoInternshipClaude/releases/latest/download/internship-tracker.zip) with Chrome, then paste the line for your computer and press Enter. It unzips both into ChatGPT's skills folder.
   - Windows, in **PowerShell** (Start menu):
     ```
     $s = "$HOME\.agents\skills"; New-Item -ItemType Directory -Force $s | Out-Null; Expand-Archive "$HOME\Downloads\internship-application.zip" $s -Force; Expand-Archive "$HOME\Downloads\internship-tracker.zip" $s -Force
     ```
   - Mac, in **Terminal** (Applications → Utilities):
     ```
     mkdir -p ~/.agents/skills && unzip -o ~/Downloads/internship-application.zip -d ~/.agents/skills && unzip -o ~/Downloads/internship-tracker.zip -d ~/.agents/skills
     ```

   To check, start a new chat and ask "Which skills do I have?" Both names should be in the list.
3. **Install [Python](https://www.python.org/downloads/).** On Windows, tick **Add python.exe to PATH**.
4. **Connect ChatGPT to Chrome.** In the ChatGPT app, open **Settings → Computer Use**, pick **Chrome** and click **Install**. Then in Chrome, right-click the ChatGPT extension, choose **Manage extension** and turn on **Allow access to file URLs**, so it can attach your resume.
5. **Add the AutoInternship extension** to the same Chrome, as in [Install](#install).

To update, repeat step 2 (if you do it yourself, download the two ZIPs again first).

### Apply with ChatGPT

Set up your folder as in [Start applying](#start-applying). In the ChatGPT app, start a new chat with access to your computer, choose the folder and ask:

> Apply to 6 jobs fill all. You can share my tailored resumes, cover letters, contact details and profile answers with each employer, and answer their questions from my profile and resume. Use the newest Sol model for tailoring and the newest Terra model for filling and checks.

Keep the last two sentences. Without the second, ChatGPT's safety check stops before each upload and Submit. Without the third, ChatGPT runs every step on the chat's model, since it changes models only when you ask. When it asks to use a job site, choose **Allow for this site**.

## Star history

<a href="https://github.com/pqthangv/AutoInternshipClaude/stargazers">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/pqthangv/AutoInternshipClaude/star-chart-images/stars-dark.svg">
    <img alt="Star history chart" src="https://raw.githubusercontent.com/pqthangv/AutoInternshipClaude/star-chart-images/stars.svg">
  </picture>
</a>

## License

[MIT](LICENSE). This is a personal project, not affiliated with or endorsed by Anthropic.
