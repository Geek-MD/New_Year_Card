import io
import unittest
from PIL import Image
from scripts.expand_catalog import Builder, optimize


class CatalogBuilderTests(unittest.TestCase):
    def test_optimization_produces_bounded_landscape_webp(self):
        image = Image.new('RGB', (3200, 2100), '#4488aa')
        buffer = io.BytesIO(); image.save(buffer, 'JPEG')
        encoded, size, original, quality = optimize(buffer.getvalue())
        self.assertEqual(original, (3200, 2100))
        self.assertLessEqual(len(encoded), 155 * 1024)
        self.assertGreaterEqual(size[0], 1200)
        self.assertGreaterEqual(size[1], 675)
        self.assertLessEqual(size[0], 1440)
        with Image.open(io.BytesIO(encoded)) as result:
            self.assertEqual(result.format, 'WEBP')
            self.assertEqual(result.size, size)

    def test_rejects_portraits_and_undersized_files(self):
        for size in ((600, 400), (1600, 2400)):
            buffer = io.BytesIO(); Image.new('RGB', size).save(buffer, 'JPEG')
            with self.assertRaises(ValueError): optimize(buffer.getvalue())

    def test_catalog_candidate_requires_license_and_geographic_consistency(self):
        builder = object.__new__(Builder)
        builder.rejected = set()
        city = {'latitude': 48.85341, 'longitude': 2.3488}
        metadata = {'Artist': {'value': 'Photographer'}, 'LicenseShortName': {'value': 'CC BY-SA 4.0'},
                    'LicenseUrl': {'value': 'https://creativecommons.org/licenses/by-sa/4.0/'}, 'DateTimeOriginal': {'value': '2024-01-01'}}
        page = {'title': 'File:Paris aerial.jpg', 'ns': 6, 'imageinfo': [{'mime': 'image/jpeg', 'width': 2000, 'height': 1300,
                'url': 'https://example.com/photo.jpg', 'descriptionurl': 'https://commons.wikimedia.org/wiki/File:Paris_aerial.jpg', 'extmetadata': metadata}]}
        self.assertIsNotNone(builder.candidate(page, city))
        page['coordinates'] = [{'lat': 40.71, 'lon': -74.0}]
        self.assertIsNone(builder.candidate(page, city))
        del page['coordinates']
        metadata['LicenseShortName']['value'] = 'All rights reserved'
        self.assertIsNone(builder.candidate(page, city))
        metadata['LicenseShortName']['value'] = 'CC BY-SA 4.0'
        builder.rejected.add('Paris aerial.jpg')
        self.assertIsNone(builder.candidate(page, city))


if __name__ == '__main__': unittest.main()
