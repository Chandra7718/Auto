# Tests

Everything here is made up: the person is Alex Johnson (alex.johnson@example.com, (123) 000-0000, from the Chrome Web Store listing's pictures), and the companies are Northwind Labs, Contoso and Fabrikam. Test pages are written by hand to copy the way a site builds its fields; never save a real application page here, even with the values removed. `test_test_data_is_made_up.py` fails on any email, phone number, profile link or name that isn't one of the made-up ones.

## Extension autofill

```
node tests/extension-autofill/run-autofill-tests.js
```

Runs the extension's real `autofill.js` on each page in `extension-autofill/pages/` in headless Chrome (Node 22 or later, no packages), with `made-up-profile.json` as the profile, and checks every field afterwards. Add a page name (or part of one) to run only that page, and `--report` to see what each fill filled, left and tidied. `CHROME_PATH` picks the browser; `AUTOFILL_JS` tests another copy of `autofill.js` (an older one, to see what a change fixed).

Each page says what it tests in a comment at the top, and ends with what the fill should leave:

```html
<script type="application/json" id="expected">
{
  "profile": { "firstName": "Alex Jordan" },
  "values": {
    "#email": "alex.johnson@example.com",
    "#state": "Illinois",
    "radio:sponsor-future": "Yes",
    "checked:#privacy": false,
    "text:#country-button": "United States of America",
    "pressed:#adult-yes": true
  },
  "left": ["Why do you want to intern at Northwind Labs?"],
  "notLeft": [],
  "check": ["Expected graduation year"],
  "alreadyFilled": { "Preferred name": "Lexi" },
  "tidied": ["Phone Number"]
}
</script>
```

- `profile`: changes to the made-up profile for this page only.
- `values`: a CSS selector and what the field holds afterwards: a box's text, a list's chosen option. `radio:<name>` is the chosen radio button's value, `checked:` a checkbox, `text:` an element's text (a site's own dropdown), `pressed:` a drawn button's `aria-checked`.
- `left` / `notLeft`: fields the report lists (or must not list) as left for Claude, by part of their label or note.
- `check`: fields the report flags with a Check line. `alreadyFilled`: boxes reported as already filled, with their value. `tidied`: boxes the fill tidied (Workday).

Every page is also checked, with nothing to write in the block, for the tags the report's Left lines use to find their fields: one per left field, numbered 0 up, each on a field marked left.

## Skill scripts and files kept in sync

```
python -m unittest discover -s tests/skill-scripts
```

- `test_fetch_posting_reads_and_screens_postings.py`: reading a posting's job data (company, place, pay, dates) and screening made-up postings against the made-up profile, with no network.
- `test_tracker_spreadsheet.py`: `tracker.py` on a spreadsheet in a temporary folder, including several calls at once. Needs openpyxl (`pip install openpyxl`).
- `test_files_kept_in_sync.py`: the scripts both skills carry, the profile's fields in the extension and the skill, the manifest's sites in PRIVACY.md, the skills' names, the changelog's section for the manifest's version, and a release build.

## Test data guard

```
python -m unittest discover -s tests -p "test_*.py"
```

## On GitHub

`.github/workflows/tests.yml` runs all three on every push and pull request.
