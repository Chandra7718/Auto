# AutoInternship

A Chrome extension that fills job applications from a profile you save once, then leaves the rest to Claude. It never submits, and never overwrites what's already filled, apart from tidying what Workday copied badly from your resume.

- **Solid green outline**: filled from your profile.
- **Dashed amber outline**: still empty, for you or Claude.

## Install

Install AutoInternship from the [Chrome Web Store](https://chromewebstore.google.com/detail/autointernship/cdfkbdkmandhnmaejaknimdhepipbpin). It also works in Edge: allow extensions from other stores when Edge asks. The profile page opens on first install. Pin AutoInternship from the puzzle-piece menu.

**Switching from a copy you loaded unpacked?** The store copy keeps its own profile. Click **Download backup** in the old copy, then **Restore from backup** in the new one. Then remove the old copy in `chrome://extensions`, so pages don't get two Fill buttons.

**For developers:** to run it from this folder, turn on **Developer mode** in `chrome://extensions` (or `edge://extensions`), click **Load unpacked** and choose the `autointernship` folder.

## Set up your profile

Fill in the profile page once. Put your current school first under Education. Attach your resume PDF (from Overleaf: **Download PDF**).

**Download backup** saves your profile as `profile.json`. Put it in your job-search folder so the `internship-application` skill can use it, or use **Restore from backup** to move your profile to another browser.

## Fill an application

Click **Fill with AutoInternship** on the right edge of the application page. A panel lists what was filled, what was already filled and what's left. You can also use **Fill this page** in the popup or **Alt+Shift+F**; those also attach your stored resume, but the page button doesn't.

On forms with several steps (Workday's **Save and Continue**), fill again on each step. Running it twice is safe.

iCIMS shows its last step's forms (veteran, disability), and sometimes whole steps after you sign in, in a frame. AutoInternship adds an **Open this form on its own page** link above it; open it there and fill as usual.

Some forms (SmartRecruiters) keep their upload box inside the site's own page components, where Claude's browser tools can't reach it. AutoInternship adds a plain box below it, such as **Resume file (AutoInternship)**. A file put there goes to the form's box, and a line under it says whether the form shows it.

On Workday's work experience step, it also tidies each job's description that Workday copied from your resume: it joins lines broken in the middle of a sentence, puts back the first "•", and removes another section's heading or the next job's first line copied in at the end. The panel lists what it changed. A description it can't sort out, or whose last bullet stops mid-sentence, is left as it is and listed as left. It also turns your phone number into the plain digits Workday's phone box takes when Workday copied it with a "+1" and brackets, puts back the rest of a two-word first name Workday cut short (emptying Middle Name when that's where the rest went), and lists a job's company box that ends with that job's location, or that sits beside an empty location box.

On Taleo, a box holding exactly your email that isn't asking for one (Chrome's saved sign-in can type it into nearby boxes) is emptied, and the panel lists it.

## Use with Claude

The `internship-application` skill in this repo reads your answers from `profile.json` and clicks the Fill button itself on each page. Then it reads the same report from the page text and works only on what's left, which is faster and uses far fewer tokens than filling every field.

## What it fills

Name, contact details, address, links, education, student questions (graduation, class standing, term, dates), work history, work authorization, sponsorship, whether you're 18 or older, relocation, government ties, salary, start date, your saved answers and your resume. That includes text boxes, dropdowns (including Greenhouse, Workday, Oracle, iCIMS, SmartRecruiters, SuccessFactors, Paylocity, Dayforce, Eightfold and Rippling's custom ones), radio buttons (including Yes/No buttons drawn by the site) and "select all that apply" checkboxes, and questions and choices written as plain text beside their box (as on iCIMS's self-identification forms).

- **Sponsorship** has two answers: "now or in the future" and "for the internship itself". A question only about this internship (or "now" without the future) gets the internship answer. If a question could mean either, it's filled only when both answers match. These answers come before your saved answers, and on a sponsorship question a saved answer counts only when its phrase is in the question itself, not in its examples ("e.g., H-1B, OPT", "For example, ...").
- **Work authorization** with more than one Yes ("Yes, without restrictions" and "Yes, with restrictions") gets the one that fits the visa or permit in your work authorization details; without details it's left for you.
- **Voluntary self-identification** (gender, pronouns, Hispanic or Latino, race, veteran, disability, LGBTQ+, transgender, sexual orientation) is filled only with the choice you pick for each, including "Decline to answer". "Not set" leaves it for you.
- **Saved answers** teach it new questions: if the question itself (not a sentence before it) contains your phrase as whole words, it uses your answer. When several phrases fit, the longest wins.

It always leaves these for you or Claude: open-ended questions, cover letters, consent and "I certify" checkboxes and Yes/No statements in your name ("I agree, if hired, I will..."), boxes for a former or second last name, religion and marital status questions, ID numbers, date of birth, bank details, the location boxes of a past job or school (your own address never goes there), the details box of an "Other" choice, and anything it can't match confidently.

## Privacy

Your profile and resume stay in this browser. AutoInternship makes no network requests. The Fill button appears only on the application sites listed in `manifest.json` (Greenhouse, Lever, Ashby, Workday and others), and only a real click starts a fill, so a web page can't start one by itself. You can hide the button on the profile page. Some job sites restrict automated tools in their terms, so review every application before you submit it. The full policy is in [PRIVACY.md](PRIVACY.md).

## If something goes wrong

- **Nothing happens on an embedded form:** open the form on its own page.
- **A field stayed amber or didn't stick:** pick it yourself or let Claude. Add a saved answer for questions you see often.
- **No Fill button:** it shows only on the listed sites, once the page has a form. Check it's turned on in the profile page. If you just reloaded the extension, reload the page too.
- **Resume didn't attach:** some sites block scripted uploads. Attach it yourself.

For developers: field matching is the `RULES` list in `autofill.js`, and the Fill button and report panel are in `bridge.js`.
