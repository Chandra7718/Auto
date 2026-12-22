# Changelog

One version covers the extension and both Claude skills. Lines starting with "Extension:" are about the extension; the rest are about the skills. The Chrome Web Store gets a new extension only when it changed, so store versions can skip. Downloads: [releases](https://github.com/pqthangv/AutoInternshipClaude/releases).

## Unreleased

Nothing yet.

## 1.1.25 - 2026-12-21
- Batches keep one Chrome tab per application, from reading the posting to submitting.
- Batches no longer stop to ask when a profile answer differs from an earlier application.
- Extension: fills SuccessFactors forms you're signed in to (closed sections, Yes/No choices), and no longer puts your home address on jobs or picks a university's law school.
- Extension: leaves "Postal Code Extension" empty, and flags an email the site read wrong from your resume.

## 1.1.24 - 2026-12-17
- Postings that send you to another site to apply (some Eightfold and company career pages) open at the real form, and more closed postings are caught before a resume is tailored.
- ChatGPT: a batch keeps all its tabs in one group and uses less of your plan's limit; the README's request now asks for Terra for filling.
- Jobvite applications pass the check before Submit, and ChatGPT Submit batches skip postings that require a graduation date you don't meet.

## 1.1.23 - 2026-12-16
- Extension: works on Paycom application forms, and answers more screening questions (a degree still in progress, work authorization with a note about visas).
- Paycom forms: the sign-in pop-up goes to you, and filled forms are submitted before the site signs you out.
- A degree you're still studying for is answered No, and a name too long for a form's box is shortened, without asking.

## 1.1.22 - 2026-12-16
- Tailored resumes can put Projects above Experience when one project matches the posting almost exactly.
- ChatGPT: batches run on subagents (forms filled on Terra, resumes tailored on Sol) and keep their tabs in one tab group.
- ChatGPT: asks permission twice per batch (before filling and before submitting) instead of for each form.

## 1.1.21 - 2026-12-15
- Extension: works on Taleo, Dover, Eightfold, Rippling and Avature application forms, and links iCIMS steps shown in a frame to their own page.
- Reads Taleo and Dover postings, and keeps more PhD-only and lab or shop roles out of the queue.

## 1.1.20 - 2026-12-15
- The skills also run in the ChatGPT desktop app, in beta: it may have bugs (see the README).

## 1.1.19 - 2026-12-14
- Extension: works on JazzHR (applytojob.com), Paylocity and Dayforce application forms.
- Tells you right away when the Fill button has no profile, and asks for a CAPTCHA only when Submit is next.

## 1.1.18 - 2026-12-11
- Extension: picks the plain race option (such as "Asian") instead of a subgroup you didn't choose.
- Catches reposted jobs you already applied to, and a few more start-date, part-time and work-authorization rules.
- Asks fewer questions your profile already answers, and confirms iCIMS submissions on the job's page.

## 1.1.17 - 2026-12-11
- Releases on GitHub, with the skills as ready-to-upload zips.
- Extension: leaves "I certify" and "I agree" statements, former last names and OPT/CPT options that don't match yours for Claude.
- Skips roles that need a security clearance (for non-citizens), and fixes blocked Submit clicks, hidden file boxes and old next steps in the tracker.

## 1.1.16 - 2026-12-09
- Extension: picks the right work authorization option, answers "18 or older", and fixes two-word first names on Workday.
- Better start-date and work-authorization screening.

## 1.1.15 - 2026-12-09
- Extension: fills SuccessFactors forms; Claude uploads files there.

## 1.1.14 - 2026-12-09
- Extension: sponsorship questions are answered from your profile, not from their examples.
- Skips hardware, business and graduate-only roles more reliably.

## 1.1.13 - 2026-12-05
- Extension: fills SmartRecruiters question steps.
- Tailored resumes keep your master's section order.

## 1.1.12 - 2026-11-25
- Extension: flags a Workday company box next to an empty location.
- At least two bullets per resume entry, cover letters that open with a detail from the posting, and "fetch new jobs" queues every match.

## 1.1.11 - 2026-11-22
- Extension: adds a file box Claude can use on SmartRecruiters.
- Reads Workable, Paylocity and SuccessFactors postings, and catches more closed or ineligible ones before tailoring.

## 1.1.10 - 2026-11-22
- Extension: fills iCIMS's own dropdown lists.

## 1.1.9 - 2026-11-21
- Extension: answers iCIMS self-identification forms, links framed iCIMS forms to their own page, and adds a "job sites to skip" box.
- Skips graduate-student roles.

## 1.1.8 - 2026-11-19
- Extension: adds "role types" and "companies to skip" boxes.
- Picks a whole batch in one step and refills it when picks drop out; adds the vanshb03 list.

## 1.1.7 - 2026-11-19
- Extension: reads iCIMS self-identification questions written beside their boxes.

## 1.1.6 - 2026-11-17
- Extension: no changes.
- Opens iCIMS forms outside their frame.

## 1.1.5 - 2026-11-17
- Extension: turns the phone number Workday copies from your resume into digits.

## 1.1.4 - 2026-11-12
- Extension: keeps your home address out of work entries.
- Skips closed postings and reads EU Greenhouse boards.

## 1.1.3 - 2026-11-12
- Extension: tidies Workday work descriptions copied badly from your resume.

## 1.1.2 - 2026-11-11
- Extension: saved answers match whole words in the question.
- Adds the speedyapply lists, and skips postings that start before you're available.

## 1.1.1 - 2026-11-10
- First version on the Chrome Web Store.
- Writes a cover letter wherever the form has a place for one.

## 1.1.0 and earlier - 2026-10-30 to 2026-11-09
- The first versions: the Fill button, resume tailoring and checks, Fill all and Submit modes, and batch runs.
