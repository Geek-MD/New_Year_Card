"""Check the files HACS/Marketplace actually installs, without network access."""
import json
from pathlib import Path
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]


class DistributionTests(unittest.TestCase):
    def test_repository_does_not_advertise_a_backend_integration(self):
        # Marketplace probes all categories; a custom_components manifest
        # makes this frontend repository appear as a second installable type.
        self.assertFalse((ROOT / 'custom_components').exists())
        manifest = json.loads((ROOT / 'hacs.json').read_text())
        self.assertFalse(manifest.get('content_in_root', False))
        self.assertTrue((ROOT / 'dist' / manifest['filename']).is_file())
        self.assertTrue(manifest['filename'].endswith('.js'))

    def test_marketplace_directory_contains_the_card_and_its_local_resources(self):
        manifest = json.loads((ROOT / 'hacs.json').read_text())
        self.assertFalse(manifest.get('content_in_root', False))
        self.assertEqual(manifest['filename'], 'New_Year_Card.js')
        dist = ROOT / 'dist'
        self.assertFalse((ROOT / manifest['filename']).exists())
        self.assertEqual((dist / manifest['filename']).read_bytes(), (ROOT / 'new-year-card.js').read_bytes())
        self.assertEqual((dist / 'city-catalog.json').read_bytes(), (ROOT / 'city-catalog.json').read_bytes())
        catalog = json.loads((dist / 'city-catalog.json').read_text())
        images = {city['image'] for city in catalog['cities']}
        self.assertEqual(images, {p.relative_to(dist).as_posix() for p in dist.rglob('*.webp')})
        for image in images:
            self.assertEqual((dist / image).read_bytes(), (ROOT / image).read_bytes(), image)
        for name in ('LICENSE', 'assets/cities/CREDITS.md'):
            self.assertEqual((dist / name).read_bytes(), (ROOT / name).read_bytes())

    def test_marketplace_zip_matches_the_installable_directory(self):
        dist = ROOT / 'dist'
        expected = {p.relative_to(dist).as_posix() for p in dist.rglob('*') if p.is_file()}
        with zipfile.ZipFile(ROOT / 'release/New_Year_Card.zip') as archive:
            self.assertIsNone(archive.testzip())
            self.assertEqual(set(archive.namelist()), expected)
            self.assertIn('New_Year_Card.js', archive.namelist())
            self.assertNotIn('image_service.py', archive.namelist())
            for name in expected:
                self.assertEqual(archive.read(name), (dist / name).read_bytes(), name)


if __name__ == '__main__': unittest.main()
