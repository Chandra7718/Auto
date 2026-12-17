"""The things in this repo that must stay in step with each other: the scripts both skills carry, the profile's fields
in the extension and the skill, the sites in the extension's manifest and its privacy policy, the skills' names, the
changelog's section for the manifest's version, and a release build that works.

    python -m unittest discover -s tests/skill-scripts
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTENSION = ROOT / 'autointernship'
SKILLS = ['internship-application', 'internship-tracker']
MANIFEST = json.loads((EXTENSION / 'manifest.json').read_text(encoding='utf-8'))


def text(path):
    return path.read_text(encoding='utf-8').replace('\r\n', '\n')


class FilesKeptInSync(unittest.TestCase):
    def test_both_skills_carry_the_same_shared_scripts(self):
        for name in ('tracker.py', 'check_resume.py'):
            with self.subTest(script=name):
                a, b = (text(ROOT / s / 'scripts' / name) for s in SKILLS)
                self.assertEqual(a, b, f'scripts/{name} differs between the two skills: copy one over the other')

    @unittest.skipUnless(shutil.which('node'), 'needs Node')
    def test_profile_template_has_the_extensions_fields_in_order(self):
        js = "const A = require(process.argv[1]); console.log(JSON.stringify(Object.keys(A.defaults())))"
        r = subprocess.run(['node', '-e', js, str(EXTENSION / 'shared.js')], capture_output=True, text=True, check=True)
        extension = json.loads(r.stdout)
        template = list(json.loads(text(ROOT / 'internship-application' / 'references' / 'profile-template.json')))
        self.assertEqual(template, extension, 'profile-template.json and defaults() in shared.js must list the same fields in the same order')

    def test_content_scripts_run_only_where_the_extension_has_access(self):
        hosts = [re.match(r'https://([^/]+)/', h).group(1) for h in MANIFEST['host_permissions']]

        def covered(host):
            return any(h == host or (h.startswith('*.') and (host == h or host.endswith(h[1:]))) for h in hosts)
        for script in MANIFEST['content_scripts']:
            for pattern in script['matches']:
                with self.subTest(match=pattern):
                    self.assertTrue(covered(re.match(r'https://([^/]+)/', pattern).group(1)), 'add its host to host_permissions')

    def test_privacy_policy_names_every_site(self):
        policy = text(EXTENSION / 'PRIVACY.md')
        for h in MANIFEST['host_permissions']:
            site = re.match(r'https://(?:\*\.)?([^/]+)/', h).group(1)
            with self.subTest(site=site):
                self.assertIn(site, policy, 'PRIVACY.md must list every site the extension can reach')

    def test_skill_names_match_their_folders(self):
        for skill in SKILLS:
            with self.subTest(skill=skill):
                head = text(ROOT / skill / 'SKILL.md').split('---')[1]
                self.assertRegex(head, rf'(?m)^name: {re.escape(skill)}$')
                self.assertRegex(head, r'(?m)^description: ".+"$')

    def test_the_changelog_has_the_manifest_version(self):
        changelog = text(ROOT / 'CHANGELOG.md')
        self.assertIn('## Unreleased', changelog)
        self.assertRegex(changelog, rf'(?m)^## {re.escape(MANIFEST["version"])} - \d{{4}}-\d{{2}}-\d{{2}}$')

    @unittest.skipUnless(shutil.which('git'), 'needs git')
    def test_a_release_builds(self):
        # The same script the release workflow runs: every extension file listed, both skills' shared scripts the
        # same, the changelog's section for this version there.
        with tempfile.TemporaryDirectory() as out:
            r = subprocess.run([sys.executable, '-B', str(ROOT / '.github' / 'scripts' / 'build_release.py'), out,
                                '--tag', f'v{MANIFEST["version"]}'], capture_output=True, text=True, cwd=ROOT)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            made = sorted(p.name for p in Path(out).glob('*.zip'))
            self.assertEqual(len(made), 3, made)
            self.assertIn('internship-application.zip', made)
            self.assertIn('internship-tracker.zip', made)


if __name__ == '__main__':
    unittest.main()
