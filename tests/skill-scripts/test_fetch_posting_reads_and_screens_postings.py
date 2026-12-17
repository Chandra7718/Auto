"""fetch_posting.py and find_internships.py without the network: reading a posting's job data (JSON-LD), finding
the site that holds a posting's form (answers from a table of made-up sites), and screening made-up postings against
the made-up profile (tests/made-up-profile.json: an F-1 student on CPT, first year of a bachelor's degree, free from
June 10 to September 20, 2027, wanting software and data roles).

    python -m unittest discover -s tests/skill-scripts
"""
import io
import json
import sys
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

sys.dont_write_bytecode = True  # no __pycache__ in the skill folder
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'internship-application' / 'scripts'))
import fetch_posting as fp  # noqa: E402
import find_internships as fi  # noqa: E402

PROFILE = json.loads((ROOT / 'tests' / 'made-up-profile.json').read_text(encoding='utf-8'))
URL = 'https://careers.example.com/jobs/1234'


def job(title='Software Engineering Intern - Summer 2027', description='', **extra):
    """A made-up JobPosting as a page's JSON-LD holds it."""
    j = {'@type': 'JobPosting', 'title': title, 'description': description,
         'hiringOrganization': {'@type': 'Organization', 'name': 'Northwind Labs'},
         'jobLocation': {'@type': 'Place', 'address': {'@type': 'PostalAddress', 'addressLocality': 'Springfield',
                                                       'addressRegion': 'IL', 'addressCountry': 'US'}},
         'datePosted': '2026-11-02', 'validThrough': '2027-01-31T23:59:59'}
    j.update(extra)
    return j


def posting(description, title='Software Engineering Intern - Summer 2027'):
    return fp.from_json_ld(job(title, description), URL)


SUMMER = 'The internship runs June 15 to August 21, 2027. You will build data tools in Python and SQL.'


class ReadsJobData(unittest.TestCase):
    def test_reads_company_role_place_and_dates(self):
        p = posting('<p>Build <b>data tools</b>.</p><ul><li>Python</li><li>SQL</li></ul>')
        self.assertEqual(p['company'], 'Northwind Labs')
        self.assertEqual(p['role'], 'Software Engineering Intern - Summer 2027')
        self.assertIn('Springfield', p['location'])
        self.assertIn('2027-01-31', p['deadline'])
        self.assertEqual(p['posted'], '2026-11-02')

    def test_turns_the_description_into_markdown(self):
        p = posting('<p>Build <b>data tools</b>.</p><ul><li>Python</li><li>SQL</li></ul>')
        self.assertIn('data tools', p['description'])
        self.assertRegex(p['description'], r'(?m)^\s*[-*] Python')
        self.assertNotIn('<li>', p['description'])

    def test_pay_ranges(self):
        def pay(value):
            return fp.from_json_ld(job(baseSalary={'@type': 'MonetaryAmount', 'currency': 'USD', 'value': value}), URL)['pay']
        self.assertEqual(pay({'minValue': 20, 'maxValue': 25, 'unitText': 'HOUR'}), '$20 to $25 per hour')
        self.assertEqual(pay({'minValue': 20, 'maxValue': 20, 'unitText': 'HOUR'}), '$20 per hour')
        self.assertEqual(pay({'minValue': 20, 'unitText': 'HOUR'}), '$20 per hour')
        # A top of 0 means none was given (Paycom's job data), not "$20 to $0".
        self.assertEqual(pay({'minValue': 20, 'maxValue': 0, 'unitText': 'HOUR'}), '$20 per hour')
        self.assertEqual(pay({'minValue': '20', 'maxValue': '0.00', 'unitText': 'HOUR'}), '$20 per hour')
        self.assertEqual(pay({'value': 52000, 'unitText': 'YEAR'}), '$52,000 per year')

    def test_remote_postings_say_so(self):
        p = fp.from_json_ld(job(jobLocationType='TELECOMMUTE'), URL)
        self.assertIn('Remote', p['location'])

    def test_finds_the_job_posting_in_a_page(self):
        data = {'@context': 'https://schema.org', '@graph': [{'@type': 'WebSite', 'name': 'Northwind careers'}, job()]}
        body = f'<html><head><script type="application/ld+json">{json.dumps(data)}</script></head><body></body></html>'
        j = fp.json_ld_posting(body)
        self.assertIsNotNone(j)
        self.assertEqual(j.get('title'), 'Software Engineering Intern - Summer 2027')

    def test_company_falls_back_to_the_site(self):
        j = job()
        del j['hiringOrganization']
        p = fp.from_json_ld(j, 'https://www.northwind.example.com/jobs/1')
        self.assertTrue(p['company_from_url'])


class FakeAnswer:
    def __init__(self, url, data):
        self.url, self.data = url, data

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def read(self):
        return self.data

    def geturl(self):
        return self.url


class FakeSites:
    """Answers fetch_posting's requests from a table instead of the network: (address start, status, body, address
    after redirects or None). An address the table doesn't have answers 404."""

    def __init__(self, *answers):
        self.answers = answers
        self.errors = []  # closed after each test, or Python warns about them

    def error(self, url, code, data):
        e = urllib.error.HTTPError(url, code, 'error', {}, io.BytesIO(data))
        self.errors.append(e)
        return e

    def __call__(self, req, timeout=None):
        url = req.full_url
        for start, code, body, final in self.answers:
            if url.startswith(start):
                data = (body if isinstance(body, str) else json.dumps(body)).encode('utf-8')
                if code >= 400:
                    raise self.error(url, code, data)
                return FakeAnswer(final or url, data)
        raise self.error(url, 404, b'<html>Not found</html>')


def job_page(extra=''):
    return f'<html><head><script type="application/ld+json">{json.dumps(job())}</script></head><body>{extra}</body></html>'


EIGHTFOLD = 'https://northwind.eightfold.ai'
EIGHTFOLD_JOB = f'{EIGHTFOLD}/careers/job/1234567'
DETAILS = f'{EIGHTFOLD}/api/pcsx/position_details?position_id=1234567'
JOB_DATA = f'{EIGHTFOLD}/api/apply/v2/jobs/1234567'
NOT_FOUND = {'status': 404, 'error': {'message': 'Position not found', 'body': ''}, 'data': {}}
OPEN = {'status': 200, 'error': {'message': '', 'body': ''},
        'data': {'id': 1234567, 'positionUserActions': {'applyAction': {'status': 'allowed'}}}}
# Northwind's own SuccessFactors-style site, where its Eightfold postings send applicants
INVITE = 'https://jobs.northwind.example.com/job-invite/7001&jobPipeline=Eightfold&lang=en_US'
SF_JOB = 'https://jobs.northwind.example.com/job/Springfield-Software-Engineering-Intern/5550001/'
SF_OPEN = ('<html><head><title>Software Engineering Intern Job Details | Northwind Labs</title></head>'
           '<body><span class="jobdescription"><p>Build data tools.</p></span></body></html>')
SF_GONE = ('<html><head><title>Software Engineering Intern Job Details | Northwind Labs</title></head>'
           '<body><p>This position is no longer accepting applications.</p></body></html>')
COMPANY_JOB = 'https://careers.northwind.example.com/us/en/job/4321/Software-Engineering-Intern'
ORACLE = 'https://northwind.fa.us2.oraclecloud.com'
ORACLE_JOB = f'{ORACLE}/hcmUI/CandidateExperience/en/sites/CX_1/job/4321'
APPLY_AT_ORACLE = ('<script>var phApp = {"job": {"jobId": "4321", "applyUrl": '
                   f'"{ORACLE}/hcmUI/CandidateExperience/en/sites/CX_1/jobs/preview/4321/easy-apply/email"}}}};</script>')
ORACLE_DATA = f'{ORACLE}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails'
ORACLE_SITE = (f'{ORACLE}/hcmUI/CandidateExperience/en/sites/CX_1/', 200, '<title>Northwind Labs Careers</title>', None)


class FindsWhereTheFormIs(unittest.TestCase):
    def setUp(self):
        fp._oracle_sites.clear()
        p = mock.patch.object(fp, 'GAP_SECONDS', 0)  # no wait between requests to one site
        p.start()
        self.addCleanup(p.stop)

    def sites(self, *answers):
        fake = FakeSites(*answers)
        p = mock.patch('urllib.request.urlopen', fake)
        p.start()
        self.addCleanup(p.stop)
        self.addCleanup(lambda: [e.close() for e in fake.errors])

    def test_reads_the_id_from_eightfold_links(self):
        for url in (EIGHTFOLD_JOB, f'{EIGHTFOLD}/careers?pid=1234567&domain=northwind.example.com',
                    f'{EIGHTFOLD}/careers/apply?pid=1234567'):
            site, ids = fp.parse(url)
            self.assertEqual(site, 'eightfold', url)
            self.assertEqual(ids['id'], '1234567', url)
        self.assertEqual(fp.parse(f'{EIGHTFOLD}/careers?query=intern'), ('eightfold', None))

    def test_a_closed_eightfold_posting_is_closed(self):
        self.sites((DETAILS, 404, NOT_FOUND, None))
        with self.assertRaises(fp.Closed):
            fp.eightfold(fp.parse(EIGHTFOLD_JOB)[1])

    def test_an_eightfold_lookup_that_fails_some_other_way_falls_back_to_the_page(self):
        # A bad lookup answers an HTML 404 page, not Eightfold's JSON answer: that says nothing about the posting.
        self.sites((DETAILS, 404, '<html><h1>Position not found</h1></html>', None), (EIGHTFOLD_JOB, 200, job_page(), None),
                   (JOB_DATA, 200, {'id': 1234567, 'apply_redirect_url': None}, None))
        p = fp.eightfold(fp.parse(EIGHTFOLD_JOB)[1])
        self.assertEqual(p['company'], 'Northwind Labs')
        self.assertNotIn('apply_url', p)

    def test_an_eightfold_posting_that_takes_applications_elsewhere_gets_that_address(self):
        # The redirect's query starts with "&"; with "?" in its place the site sends it on to the posting's page.
        fixed = INVITE.replace('&', '?', 1)
        self.sites((DETAILS, 200, OPEN, None), (EIGHTFOLD_JOB, 200, job_page(), None),
                   (JOB_DATA, 200, {'id': 1234567, 'apply_redirect_url': INVITE}, None), (fixed, 200, SF_OPEN, SF_JOB))
        p = fp.eightfold(fp.parse(EIGHTFOLD_JOB)[1])
        self.assertEqual(p['role'], 'Software Engineering Intern - Summer 2027')
        self.assertEqual(p['apply_url'], SF_JOB)

    def test_an_eightfold_posting_whose_other_site_says_it_closed_is_closed(self):
        self.sites((DETAILS, 200, OPEN, None), (EIGHTFOLD_JOB, 200, job_page(), None),
                   (JOB_DATA, 200, {'id': 1234567, 'apply_redirect_url': INVITE}, None),
                   (INVITE.replace('&', '?', 1), 200, SF_GONE, SF_JOB))
        with self.assertRaises(fp.Closed):
            fp.eightfold(fp.parse(EIGHTFOLD_JOB)[1])

    def test_a_company_page_that_sends_applicants_to_oracle_gets_its_oracle_address(self):
        self.sites((COMPANY_JOB, 200, job_page(APPLY_AT_ORACLE), None), ORACLE_SITE,
                   (ORACLE_DATA, 200, {'items': [{'Title': 'Software Engineering Intern'}]}, None))
        p = fp.other({'url': COMPANY_JOB})
        self.assertEqual(p['apply_url'], ORACLE_JOB)

    def test_a_company_page_whose_oracle_posting_is_gone_goes_to_the_browser_at_oracle(self):
        self.sites((COMPANY_JOB, 200, job_page(APPLY_AT_ORACLE), None), ORACLE_SITE, (ORACLE_DATA, 200, {'items': []}, None))
        with tempfile.TemporaryDirectory() as out:
            item, p = fp.fetch_item(1, COMPANY_JOB, out, None, None, set())
        self.assertIs(item['ok'], False)
        self.assertNotIn('closed', item)
        self.assertEqual(item['apply_url'], ORACLE_JOB)

    def test_an_oracle_link_for_another_job_is_not_this_postings_form(self):
        other_job = APPLY_AT_ORACLE.replace('4321', '9876')
        self.sites((COMPANY_JOB, 200, job_page(other_job), None))
        self.assertNotIn('apply_url', fp.other({'url': COMPANY_JOB}))


class ScreensPostings(unittest.TestCase):
    """screen() says skip only for clear cases; check means the main session judges it; ok goes ahead."""

    @classmethod
    def setUpClass(cls):
        cls.st = fp.user_status(PROFILE)

    def verdict(self, description, title='Software Engineering Intern - Summer 2027'):
        return fp.screen(posting(description, title), self.st)[0]

    def test_reads_the_profile(self):
        self.assertIs(self.st['citizen'], False)  # a visa in workAuthDetails
        self.assertEqual(self.st['visa'], 'F-1')
        self.assertEqual(self.st['degree'], "Bachelor's")
        self.assertTrue(self.st['below_senior'])
        self.assertEqual(str(self.st['available_from']), '2027-06-10')
        self.assertEqual(str(self.st['available_until']), '2027-09-20')

    def test_a_plain_summer_internship_is_ok(self):
        self.assertEqual(self.verdict(SUMMER), 'ok')

    def test_a_sponsorship_line_alone_never_stops_a_student_below_senior(self):
        self.assertEqual(self.verdict(SUMMER + ' We are unable to sponsor visas for this position.'), 'ok')

    def test_work_that_may_involve_export_control_rules_no_one_out(self):
        self.assertEqual(self.verdict(SUMMER + ' This work may involve export-controlled information.'), 'ok')

    def test_required_citizenship_is_a_skip(self):
        self.assertEqual(self.verdict(SUMMER + ' Applicants must be U.S. citizens.'), 'skip')

    def test_a_required_clearance_is_a_skip(self):
        self.assertEqual(self.verdict(SUMMER + ' An active Secret security clearance is required.'), 'skip')

    def test_no_cpt_is_a_skip(self):
        self.assertEqual(self.verdict(SUMMER + ' We cannot sign CPT or OPT paperwork.'), 'skip')

    def test_a_start_before_the_student_is_free_is_a_skip(self):
        self.assertEqual(self.verdict('The internship runs from June 1 to August 14, 2027. Python and SQL.'), 'skip')

    def test_a_graduate_only_role_is_a_skip_for_an_undergraduate(self):
        self.assertEqual(self.verdict(SUMMER, title='PhD Machine Learning Research Intern'), 'skip')

    def test_part_time_work_during_the_school_year_is_flagged(self):
        self.assertNotEqual(self.verdict('This is a part-time role, 15 hours per week during the academic year. Python.',
                                         title='Software Engineering Intern - Part-Time'), 'ok')

    def test_an_unclear_title_on_a_hardware_posting_is_flagged(self):
        # A clear hardware title never gets here: the queue drops it (ReadsRolesAndDegrees below).
        self.assertEqual(self.verdict('Summer 2027, June 15 to August 21. Draw PCB schematics, debug circuits with oscilloscopes '
                                      'and multimeters, and write Verilog for our FPGA boards.', title='Engineering Intern'), 'check')


class ReadsRolesAndDegrees(unittest.TestCase):
    def test_degree_levels(self):
        self.assertEqual(fi.degree_level('Bachelor of Science'), "Bachelor's")
        self.assertEqual(fi.degree_level('Master of Science'), "Master's")

    def test_wanted_roles_from_the_profile(self):
        wanted = fi.wanted_roles(PROFILE)
        self.assertIn('software', wanted)
        self.assertIn('data', wanted)

    def test_role_fits(self):
        wanted = fi.wanted_roles(PROFILE)
        self.assertTrue(fi.role_fits('Data Science Intern', wanted))
        self.assertTrue(fi.role_fits('Software Engineering Intern', wanted))
        self.assertFalse(fi.role_fits('Mechanical Engineering Intern', wanted))

    def test_the_queue_drops_other_kinds_of_role(self):
        wanted = fi.wanted_roles(PROFILE)
        self.assertIs(fi.listing_fits('Hardware Engineering Intern', '', wanted), False)
        self.assertIsNot(fi.listing_fits('Data Analyst Intern', '', wanted), False)

    def test_new_grad_jobs_are_not_internships(self):
        self.assertTrue(fi.not_internship('Software Engineer, New Grad 2027', 'Summer 2027'))
        self.assertFalse(fi.not_internship('Software Engineering Intern', 'Summer 2027'))


if __name__ == '__main__':
    unittest.main()
