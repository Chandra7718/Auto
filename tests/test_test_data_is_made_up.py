"""Guards the test files against real personal details: every person, email, phone number and profile link in tests/
must be one of the made-up ones. Runs on GitHub too, where nobody's real profile is available to compare with, so
it checks against what's allowed rather than against anyone's details.

    python -m unittest discover -s tests -p "test_*.py"
"""
import json
import re
import unittest
from pathlib import Path

TESTS = Path(__file__).resolve().parent
TEXT_FILES = {'.html', '.js', '.json', '.py', '.md', '.css', '.txt', '.yml', '.yaml', '.tex'}

# The made-up people (the Chrome Web Store listing's Alex Johnson, and the skills' examples).
NAMES = {'alex', 'johnson', 'alex jordan', 'jordan', 'maya', 'chen', 'lexi', ''}
EMAIL = re.compile(r'[\w.+-]+@([\w-]+(?:\.[\w-]+)+)')
EMAIL_DOMAINS = {'example.com', 'example.edu', 'example.org'}
# A North American number, with or without the country code and separators.
PHONE = re.compile(r'(?<![\w.])(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?![\w])')
PROFILE_LINK = re.compile(r'(?:linkedin\.com/in|github\.com)/([\w-]+)', re.I)


def text_files():
    for p in sorted(TESTS.rglob('*')):
        if p.is_file() and p.suffix.lower() in TEXT_FILES and '__pycache__' not in p.parts:
            yield p, p.read_text(encoding='utf-8', errors='replace')


class TestDataIsMadeUp(unittest.TestCase):
    def test_emails_use_example_domains(self):
        for p, text in text_files():
            for m in EMAIL.finditer(text):
                with self.subTest(file=p.name, email=m.group(0)):
                    self.assertIn(m.group(1).lower(), EMAIL_DOMAINS, 'use a made-up address at example.com')

    def test_phone_numbers_cannot_be_real(self):
        # A number whose exchange (the middle three digits) is 000 is never assigned to anyone. All 9s is a format
        # written on a form ("999-999-9999"), not a number.
        for p, text in text_files():
            for m in PHONE.finditer(text):
                if set(''.join(m.groups())) == {'9'}:
                    continue
                with self.subTest(file=p.name, phone=m.group(0)):
                    self.assertEqual(m.group(2), '000', 'use a made-up number such as (123) 000-0000')

    def test_profile_links_are_made_up(self):
        for p, text in text_files():
            for m in PROFILE_LINK.finditer(text):
                with self.subTest(file=p.name, link=m.group(0)):
                    self.assertIn('example', m.group(1).lower(), 'use a made-up handle such as alex-johnson-example')

    def test_profiles_name_only_made_up_people(self):
        profiles = [json.loads((TESTS / 'made-up-profile.json').read_text(encoding='utf-8'))]
        for page in sorted((TESTS / 'extension-autofill' / 'pages').glob('*.html')):
            m = re.search(r'<script type="application/json" id="expected">(.*?)</script>', page.read_text(encoding='utf-8'), re.S)
            self.assertIsNotNone(m, f'{page.name} has no expected block')
            profiles.append(json.loads(m.group(1)).get('profile', {}))
        for prof in profiles:
            for key in ('firstName', 'lastName', 'preferredName'):
                if key in prof:
                    with self.subTest(field=key, value=prof[key]):
                        self.assertIn(prof[key].strip().lower(), NAMES, 'use a made-up name (Alex Johnson)')

    def test_no_saved_pages(self):
        # Pages saved from a real site carry real companies, and often the details typed into them.
        for p, text in text_files():
            if p.suffix == '.html':
                with self.subTest(file=p.name):
                    self.assertNotIn('saved from url', text)
                    self.assertNotRegex(text, r'_files/', 'test pages are written by hand, never saved from a site')


if __name__ == '__main__':
    unittest.main()
