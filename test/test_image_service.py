import tempfile
import io
from email.message import Message
from pathlib import Path
import unittest
from unittest.mock import patch

from image_service import BackgroundService, GoogleSelector, parse_google_html, probe_image, search_url


class SelectorTests(unittest.TestCase):
    def test_city_query_is_encoded_not_hardcoded(self):
        self.assertIn('q=Santiago+aerial+view', search_url('Santiago'))
        self.assertIn('q=New+York+aerial+view', search_url('New York'))

    def test_html_dimensions_do_not_replace_original_file_verification(self):
        prefix = '/imgres?imgurl=https%3A%2F%2Fexample.com%2Fphoto.jpg&amp;imgrefurl=https%3A%2F%2Fexample.com%2Fsource'
        self.assertEqual(parse_google_html(f'<a href="{prefix}&amp;w=300&amp;h=200">photo</a>')[0]['url'], 'https://example.com/photo.jpg')
        self.assertEqual(parse_google_html('<img src="data:image/jpeg;base64,AA">'), [])

    def test_html_parser_extracts_originals_in_order_without_duplicates(self):
        html = '''<img src="https://encrypted-tbn0.gstatic.com/images?q=small">
        <a href="/imgres?imgurl=https%3A%2F%2Fphotos.example.com%2Ffirst.jpg&amp;imgrefurl=https%3A%2F%2Fexample.com%2Fsource"><img src="data:image/jpeg;base64,AA"></a>
        <script>var data=[ ["https://photos.example.com/second.jpg?x=1\\u0026y=2",900,1600],null,"https://example.com/second-source"];</script>
        <img data-iurl="https://photos.example.com/third.jpg" alt="City from above">
        <a href="/imgres?imgurl=https%3A%2F%2Fphotos.example.com%2Ffirst.jpg">duplicate</a>'''
        results = parse_google_html(html)
        self.assertEqual([item['url'] for item in results], [
            'https://photos.example.com/first.jpg', 'https://photos.example.com/second.jpg?x=1&y=2', 'https://photos.example.com/third.jpg'])
        self.assertEqual(results[0]['source'], 'https://example.com/source')
        self.assertEqual(results[1]['source'], 'https://example.com/second-source')

    def test_selector_verifies_each_link_and_stops_at_first_adequate_original(self):
        html = ''.join(f'<a href="/imgres?imgurl=https%3A%2F%2Fexample.com%2F{name}.jpg&amp;imgrefurl=https%3A%2F%2Fexample.com%2Fsource&amp;w=9999&amp;h=9999">photo</a>'
                       for name in ['broken', 'small', 'portrait', 'adequate', 'larger'])
        checked = []
        def probe(url):
            checked.append(url)
            if 'broken' in url:
                raise ValueError('404')
            if 'small' in url:
                return 320, 200
            if 'portrait' in url:
                return 1600, 2400
            return 1600, 900
        selected = GoogleSelector(fetch_html=lambda url: html, probe=probe).select('New York')
        self.assertTrue(selected['url'].endswith('/adequate.jpg'))
        self.assertEqual(selected['city'], 'New York')
        self.assertEqual(len(checked), 4)
        self.assertEqual(selected['width'], 1600)

    def test_html_without_results_reports_the_actual_response(self):
        selector = GoogleSelector(fetch_html=lambda url: '<html><a href="/httpservice/retry/enablejs">Enable JavaScript</a></html>')
        with self.assertRaisesRegex(RuntimeError, 'JavaScript-required HTML'):
            selector.select('Santiago')

    def test_image_probe_reads_real_dimensions_and_rejects_html(self):
        from PIL import Image
        image_bytes = io.BytesIO()
        Image.new('RGB', (1600, 900)).save(image_bytes, format='JPEG')
        def response(data, content_type):
            stream = io.BytesIO(data)
            stream.headers = Message()
            stream.headers['Content-Type'] = content_type
            return stream
        with patch('image_service.open_public', return_value=response(image_bytes.getvalue(), 'image/jpeg')):
            self.assertEqual(probe_image('https://example.com/original.jpg'), (1600, 900))
        with patch('image_service.open_public', return_value=response(b'<html>not an image</html>', 'text/html')):
            with self.assertRaises(ValueError):
                probe_image('https://example.com/not-an-image.jpg')

    def test_city_changes_follow_coordinates_and_reuse_cache(self):
        class Resolver:
            def resolve(self, lat, lon):
                return ('New York', 'US') if lat > 0 else ('Santiago', 'CL')

        class Selector:
            def __init__(self):
                self.queries = []

            def select(self, city):
                self.queries.append(city)
                return {'city': city, 'url': 'https://example.com/photo.jpg'}

        with tempfile.TemporaryDirectory() as directory:
            selector = Selector()
            service = BackgroundService(Resolver(), selector, Path(directory) / 'cache.json')
            self.assertEqual(service.background(-33.4489, -70.6693)['city'], 'Santiago')
            self.assertEqual(service.background(40.7128, -74.0060)['city'], 'New York')
            self.assertTrue(service.background(40.7128, -74.0060)['cached'])
            self.assertEqual(selector.queries, ['Santiago', 'New York'])
            content = service.cache_path.read_text()
            self.assertNotIn('40.7128', content)
            self.assertNotIn('-33.4489', content)
            service.cache['New York|US']['time'] = 0
            def blocked(city):
                raise RuntimeError('verification required')
            selector.select = blocked
            self.assertTrue(service.background(40.7128, -74.0060)['stale'])
            self.assertTrue(service.background(40.7128, -74.0060)['stale'])
            with self.assertRaises(ValueError):
                service.background(float('nan'), 0)


if __name__ == '__main__':
    unittest.main()
