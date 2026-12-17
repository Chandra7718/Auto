#!/usr/bin/env python3
"""Build a release: the extension zip, the two skill zips and the release notes.

    python .github/scripts/build_release.py OUT_DIR [--tag vX.Y.Z] [--notes NOTES.md]

OUT_DIR gets:
  autointernship-X.Y.Z.zip     the files the Chrome Web Store takes (README.md and PRIVACY.md stay out)
  internship-application.zip   each skill folder at the zip's root, the way the Claude app's skill
  internship-tracker.zip       upload expects it; only files git tracks, so no __pycache__ or test files

--tag    stops unless the tag is "v" plus manifest.json's version, so a release can't carry the wrong
         version (the release workflow passes the tag it was started for).
--notes  writes that version's section of CHANGELOG.md, plus how to install, for the release page.

One version number covers the extension and both skills: they change together (the skills read the
extension's Fill report and use its file boxes), so a release is a set that works together.
Exits 1 with the reason when anything doesn't match.
"""
import argparse
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTENSION = ROOT / 'autointernship'
# The store package, in the order the store upload has always used.
EXTENSION_FILES = ['manifest.json', 'background.js', 'runner.js', 'autofill.js', 'bridge.js', 'shared.js',
                   'popup.html', 'popup.js', 'options.html', 'options.js', 'styles.css', 'icons', 'fonts']
# Tracked in the extension folder but not part of the package: GitHub reads them.
EXTENSION_DOCS = {'README.md', 'PRIVACY.md'}
SKILLS = ['internship-application', 'internship-tracker']
# Scripts both skills carry; they must be the same file (each skill is installed on its own).
SHARED_SCRIPTS = ['scripts/tracker.py', 'scripts/check_resume.py']

REPO = 'https://github.com/pqthangv/AutoInternshipClaude'
STORE = 'https://chromewebstore.google.com/detail/autointernship/cdfkbdkmandhnmaejaknimdhepipbpin'


def fail(msg):
    print(f'build_release: {msg}', file=sys.stderr)
    sys.exit(1)


def tracked(folder):
    """Files git tracks under folder, as paths relative to the repo root."""
    out = subprocess.run(['git', '-C', str(ROOT), 'ls-files', '-z', '--', folder],
                         capture_output=True, check=True).stdout.decode('utf-8')
    return sorted(p for p in out.split('\0') if p)


def same_text(a, b):
    # The working tree may have CRLF on Windows and LF elsewhere; compare the text.
    return a.read_bytes().replace(b'\r\n', b'\n') == b.read_bytes().replace(b'\r\n', b'\n')


def add_tree(zf, base, rel_paths):
    """Write files (paths relative to base) with an entry for each folder first, like a zip
    made by Windows' or macOS' Compress."""
    seen = set()
    for rel in rel_paths:
        parts = Path(rel).parts
        for i in range(1, len(parts)):
            d = '/'.join(parts[:i])
            if d not in seen:
                seen.add(d)
                zf.write(base / d, d + '/')
        zf.write(base / rel, '/'.join(parts))


def build_extension(out, version):
    files = {p.split('/', 1)[1] for p in tracked('autointernship')}
    top = {f.split('/', 1)[0] for f in files}
    # A new file the package list doesn't name would be silently left out of the store zip.
    missing = sorted(top - set(EXTENSION_FILES) - EXTENSION_DOCS)
    if missing:
        fail(f'autointernship/ has files the package list leaves out: {", ".join(missing)}; '
             'add them to EXTENSION_FILES (or EXTENSION_DOCS) in this script')
    path = out / f'autointernship-{version}.zip'
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zf:
        for name in EXTENSION_FILES:
            if name in files:
                zf.write(EXTENSION / name, name)
            else:  # a folder: its tracked files, sorted
                inside = sorted(f for f in files if f.startswith(name + '/'))
                if not inside:
                    fail(f'autointernship/{name} is missing')
                add_tree(zf, EXTENSION, inside)
    return path


def build_skill(out, skill):
    files = tracked(skill)
    if f'{skill}/SKILL.md' not in files:
        fail(f'{skill}/SKILL.md is missing')
    path = out / f'{skill}.zip'
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zf:
        add_tree(zf, ROOT, files)
    return path


def changelog_section(version):
    text = (ROOT / 'CHANGELOG.md').read_text(encoding='utf-8')
    heading = re.compile(r'^## \[?(\S+?)\]?(\s|$)', re.M)
    marks = list(heading.finditer(text))
    for i, m in enumerate(marks):
        if m.group(1) == version:
            end = marks[i + 1].start() if i + 1 < len(marks) else len(text)
            body = text[text.index('\n', m.start()) + 1:end].strip()
            if not body:
                fail(f'the {version} section of CHANGELOG.md is empty')
            return body
    fail(f'CHANGELOG.md has no "## {version}" section: move the Unreleased lines under one first')


def notes(version, extension_zip):
    return f"""{changelog_section(version)}

---

**Install or update**

- Extension: from the [Chrome Web Store]({STORE}), which updates it for you (a new version can take a few days to reach the store). Or unzip `{extension_zip}` and load the folder with **Load unpacked** on `chrome://extensions` (Developer mode on).
- Skills: download `internship-application.zip` and `internship-tracker.zip` below. In Claude, open **Customize → Skills** and upload both, in place of the old ones. For ChatGPT (beta), follow [Install for ChatGPT]({REPO}#install-for-chatgpt).

All changes: [CHANGELOG.md]({REPO}/blob/main/CHANGELOG.md)
"""


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('out', help='folder for the zips (made if missing)')
    ap.add_argument('--tag', help='the release tag; must be v plus the manifest version')
    ap.add_argument('--notes', help='write the release notes to this file')
    args = ap.parse_args()

    version = json.loads((EXTENSION / 'manifest.json').read_text(encoding='utf-8'))['version']
    if args.tag and args.tag != f'v{version}':
        fail(f'tag {args.tag} doesn\'t match manifest.json\'s version {version} (the tag should be v{version})')
    for rel in SHARED_SCRIPTS:
        a, b = (ROOT / s / rel for s in SKILLS)
        if not same_text(a, b):
            fail(f'{rel} differs between the two skills: copy one over the other')

    notes_text = notes(version, f'autointernship-{version}.zip') if args.notes else None
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    made = [build_extension(out, version)] + [build_skill(out, s) for s in SKILLS]
    if notes_text is not None:
        Path(args.notes).write_text(notes_text, encoding='utf-8')
    for p in made:
        with zipfile.ZipFile(p) as zf:
            print(f'{p}  ({len(zf.namelist())} entries)')
    if args.notes:
        print(args.notes)


if __name__ == '__main__':
    main()
