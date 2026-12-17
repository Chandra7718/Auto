"""tracker.py, on a spreadsheet in a temporary folder: adding rows, refusing duplicates, updating a status, finding
rows, the summary, bad input, and several calls at once (a batch logs applications in parallel). Needs openpyxl.

    python -m unittest discover -s tests/skill-scripts
"""
import datetime as dt
import json
import subprocess
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TRACKER = ROOT / 'internship-application' / 'scripts' / 'tracker.py'

try:
    import openpyxl  # noqa: F401
    HAVE_OPENPYXL = True
except ImportError:
    HAVE_OPENPYXL = False


def run(*args):
    """(exit code, the JSON object tracker.py prints)."""
    r = subprocess.run([sys.executable, '-B', str(TRACKER), *args], capture_output=True, text=True, encoding='utf-8')
    return r.returncode, json.loads(r.stdout)


@unittest.skipUnless(HAVE_OPENPYXL, 'openpyxl is missing (pip install openpyxl)')
class TrackerSpreadsheet(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.file = str(Path(self.dir.name) / 'tracker.xlsx')

    def tearDown(self):
        self.dir.cleanup()

    def add(self, company='Northwind Labs', role='Data Intern', *more):
        return run('add', self.file, '--set', f'company={company}', '--set', f'role={role}', '--set', 'term=Summer 2027', *more)

    def test_add_makes_the_file_and_the_first_row(self):
        code, out = self.add()
        self.assertEqual(code, 0)
        self.assertTrue(out['created'])
        self.assertTrue(Path(self.file).exists())
        row = out['row']
        self.assertEqual(row['id'], 'A0001')
        self.assertEqual(row['status'], 'Ready to submit')
        self.assertEqual(row['date_added'], dt.date.today().isoformat())

    def test_the_same_posting_twice_returns_the_first_row(self):
        _, first = self.add()
        code, again = self.add()
        self.assertEqual(code, 0)
        self.assertTrue(again['duplicate'])
        self.assertEqual(again['row']['id'], first['row']['id'])
        _, found = run('find', self.file)
        self.assertEqual(found['count'], 1)

    def test_ids_count_up(self):
        self.add('Northwind Labs')
        _, second = self.add('Contoso')
        self.assertEqual(second['row']['id'], 'A0002')

    def test_update_changes_the_status_and_keeps_the_rest(self):
        self.add('Northwind Labs', 'Data Intern', '--set', 'notes=Workday account: alex.johnson@example.com')
        code, out = run('update', self.file, '--id', 'A0001', '--set', 'status=Submitted', '--set', 'next_step=')
        self.assertEqual(code, 0)
        _, found = run('find', self.file, '--id', 'A0001')
        row = found['rows'][0]
        self.assertEqual(row['status'], 'Submitted')
        self.assertEqual(row['status_updated'], dt.date.today().isoformat())
        self.assertEqual(row['notes'], 'Workday account: alex.johnson@example.com')

    def test_find_by_part_of_the_company_name(self):
        self.add('Northwind Labs')
        self.add('Contoso')
        _, found = run('find', self.file, '--company', 'north')
        self.assertEqual([r['company'] for r in found['rows']], ['Northwind Labs'])
        _, none = run('find', self.file, '--company', 'fabrikam')
        self.assertEqual(none['count'], 0)

    def test_summary_counts_statuses(self):
        self.add('Northwind Labs')
        self.add('Contoso')
        run('update', self.file, '--id', 'A0002', '--status', 'Submitted')
        code, out = run('summary', self.file)
        self.assertEqual(code, 0)
        self.assertEqual(out['total'], 2)
        self.assertEqual(out['by_status'], {'Ready to submit': 1, 'Submitted': 1})

    def test_bad_input_is_refused(self):
        self.add()
        code, out = run('update', self.file, '--id', 'A0001', '--status', 'Bogus')
        self.assertEqual(code, 1)
        self.assertIn('unknown status', out['error'])
        code, out = run('update', self.file, '--id', 'A0099', '--status', 'Submitted')
        self.assertEqual(code, 1)
        self.assertFalse(out['ok'])

    def test_several_calls_at_once_each_get_their_own_row(self):
        companies = ['Northwind Labs', 'Contoso', 'Fabrikam', 'Northwind Traders', 'Contoso Pharmaceuticals']
        with ThreadPoolExecutor(len(companies)) as pool:
            results = list(pool.map(lambda c: self.add(c), companies))
        self.assertTrue(all(code == 0 for code, _ in results))
        ids = sorted(out['row']['id'] for _, out in results)
        self.assertEqual(ids, [f'A000{i}' for i in range(1, 6)])
        _, found = run('find', self.file)
        self.assertEqual(found['count'], 5)


if __name__ == '__main__':
    unittest.main()
