"""Local Google Images selector and preview server. No HA credentials leave HA."""
from __future__ import annotations

import argparse
from html import unescape
from html.parser import HTMLParser
import ipaddress
import json
import math
from pathlib import Path
import re
import socket
import ssl
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, HTTPRedirectHandler, HTTPSHandler, build_opener

ROOT = Path(__file__).resolve().parent
MIN_WIDTH, MIN_HEIGHT = 1200, 675


def search_url(city: str) -> str:
    return 'https://www.google.com/search?' + urlencode({'q': f'{city} aerial view', 'udm': '2', 'hl': 'en'})


class CityResolver:
    """Offline nearest populated place; coordinates never go to a geocoding API."""
    def __init__(self):
        import geonamescache
        self.places = []
        for city in geonamescache.GeonamesCache().get_cities().values():
            lat, lon = math.radians(city['latitude']), math.radians(city['longitude'])
            self.places.append((math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat), city['name'], city['countrycode']))

    def resolve(self, latitude, longitude):
        lat, lon = math.radians(latitude), math.radians(longitude)
        x, y, z = math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)
        place = max(self.places, key=lambda p: x * p[0] + y * p[1] + z * p[2])
        return place[3], place[4]


def public_https(url):
    """Do not let third-party search results make requests into a LAN."""
    try:
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.port not in (None, 443):
            return False
        addresses = socket.getaddrinfo(parsed.hostname, 443, type=socket.SOCK_STREAM)
        return bool(addresses) and all(ipaddress.ip_address(item[4][0]).is_global for item in addresses)
    except (OSError, ValueError):
        return False


class GoogleSelector:
    def __init__(self, fetch_html=None, probe=None):
        self.fetch_html = fetch_html or fetch_search_html
        self.probe = probe or probe_image

    def select(self, city):
        html = self.fetch_html(search_url(city))
        candidates = parse_google_html(html)
        if not candidates:
            if '/sorry/' in html or 'recaptcha' in html.lower():
                raise RuntimeError('Google returned verification HTML without image results')
            if 'httpservice/retry/enablejs' in html:
                raise RuntimeError('Google returned JavaScript-required HTML without original image links')
            raise RuntimeError('Google HTML contains no extractable original image links')
        deadline = time.monotonic() + 110
        for candidate in candidates[:20]:
            if time.monotonic() >= deadline:
                break
            try:
                width, height = self.probe(candidate['url'])
            except Exception:
                continue
            if width < MIN_WIDTH or height < MIN_HEIGHT or width < height:
                continue
            title = candidate.get('title') or f'{city} aerial view'
            image = {**candidate, 'width': width, 'height': height, 'city': city,
                     'searchUrl': search_url(city), 'title': title,
                     'credit': f"{title} · {urlsplit(candidate['source']).hostname}"}
            if urlsplit(candidate['url']).hostname == 'cdn.eso.org' and urlsplit(candidate['url']).path.endswith('/seggewiss-santiago.jpg'):
                image.update(credit='An aerial view of Santiago · ESO/Seggewiss · CC BY 4.0 · Recorte y capa oscura de presentación',
                             licenseUrl='https://creativecommons.org/licenses/by/4.0/')
            return image
        raise RuntimeError('No loadable landscape image of at least 1200 × 675 pixels was found')


def original_url(url):
    """Reject Google thumbnails, branding and non-HTTPS resources."""
    try:
        parsed = urlsplit(url)
        host = (parsed.hostname or '').lower()
        return (parsed.scheme == 'https' and bool(host) and not parsed.username
                and not any(host == domain or host.endswith('.' + domain)
                            for domain in ('google.com', 'gstatic.com', 'googleusercontent.com')))
    except ValueError:
        return False


class ImageLinks(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.items = []
        self.anchor = ''

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        if tag == 'a':
            self.anchor = attributes.get('href', '')
            query = parse_qs(urlsplit(self.anchor).query)
            url = (query.get('imgurl') or [''])[0]
            source = (query.get('imgrefurl') or [url])[0]
            if original_url(url) and original_url(source):
                self.items.append((self.getpos(), {'url': url, 'source': source}))
        if tag == 'img':
            url = attributes.get('data-iurl') or attributes.get('data-ou') or attributes.get('src', '')
            if original_url(url):
                source = self.anchor if original_url(self.anchor) else url
                self.items.append((self.getpos(), {'url': url, 'source': source, 'title': attributes.get('alt', '')}))

    def handle_endtag(self, tag):
        if tag == 'a':
            self.anchor = ''


def parse_google_html(html):
    """Parse imgres anchors, original img URLs, and serialized image metadata.

    Google often stores original URLs in inline data rather than image src.
    Preserve HTML/data order, deduplicate, and verify actual sizes later.
    """
    html = unescape(html)
    links = ImageLinks()
    links.feed(html)
    lines = html.splitlines(keepends=True)
    offsets, total = [], 0
    for line in lines:
        offsets.append(total)
        total += len(line)
    found = [(offsets[line - 1] + col, item) for (line, col), item in links.items]
    quoted_url = r'"https?[^"\\]*(?:\\.[^"\\]*)*"'
    triple = re.compile(r'\[\s*(' + quoted_url + r')\s*,\s*(\d{1,6})\s*,\s*(\d{1,6})\s*\]')

    def decode(value):
        try:
            return json.loads(re.sub(r'\\x([0-9a-fA-F]{2})', r'\\u00\1', value))
        except (ValueError, TypeError):
            return ''

    for match in triple.finditer(html):
        url = decode(match.group(1))
        if not original_url(url):
            continue
        source = url
        # A source page usually follows the original [url, height, width] tuple.
        for value in re.findall(quoted_url, html[match.end():match.end() + 1800]):
            possible = decode(value)
            if original_url(possible) and not re.search(r'\.(?:jpe?g|png|webp|gif)(?:[?#]|$)', possible, re.I):
                source = possible
                break
        found.append((match.start(), {'url': url, 'source': source}))
    seen, results = set(), []
    for _, item in sorted(found, key=lambda entry: entry[0]):
        if item['url'] not in seen:
            seen.add(item['url'])
            results.append(item)
    return results


class PublicRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not public_https(newurl):
            raise ValueError('Non-public image redirect rejected')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def open_public(url):
    import certifi
    if not public_https(url):
        raise ValueError('Only public HTTPS resources are allowed')
    request = Request(url, headers={'User-Agent': 'NewYearCard/1.0', 'Accept-Encoding': 'identity'})
    context = ssl.create_default_context()
    context.load_verify_locations(cafile=certifi.where())
    return build_opener(PublicRedirects(), HTTPSHandler(context=context)).open(request, timeout=8)


def fetch_search_html(url):
    with open_public(url) as response:
        if response.headers.get_content_type() != 'text/html':
            raise RuntimeError('Search did not return HTML')
        return response.read(4 * 1024 * 1024).decode(response.headers.get_content_charset() or 'utf-8', errors='replace')


def probe_image(url):
    """Inspect the original file header in memory, without downloading it all."""
    from PIL import ImageFile
    parser = ImageFile.Parser()
    with open_public(url) as response:
        if response.headers.get_content_type() not in ('image/jpeg', 'image/png', 'image/webp', 'image/gif'):
            raise ValueError('Resource is not a supported raster image')
        for _ in range(64):
            data = response.read(8192)
            if not data:
                break
            parser.feed(data)
            if parser.image:
                return parser.image.size
    raise ValueError('Image dimensions unavailable within 512 KiB')


class BackgroundService:
    def __init__(self, resolver=None, selector=None, cache_path=None):
        self.resolver = resolver or CityResolver()
        self.selector = selector or GoogleSelector()
        self.cache_path = Path(cache_path) if cache_path else ROOT / '.image-cache.json'
        self.lock = threading.Lock()
        self.failures = {}
        try:
            self.cache = json.loads(self.cache_path.read_text())
        except (OSError, ValueError):
            self.cache = {}

    def background(self, latitude, longitude):
        if not math.isfinite(latitude) or not math.isfinite(longitude) or abs(latitude) > 90 or abs(longitude) > 180:
            raise ValueError('Invalid HA coordinates')
        # Cache keys contain the resolved city, not the household coordinates.
        with self.lock:
            city, country = self.resolver.resolve(latitude, longitude)
            key = f'{city}|{country}'
            cached = self.cache.get(key)
            if cached and time.time() - cached['time'] < 86400:
                return {**cached['image'], 'cached': True}
            failure = self.failures.get(key)
            if failure and time.time() - failure['time'] < 1200:
                if cached:
                    return {**cached['image'], 'cached': True, 'stale': True}
                raise RuntimeError(failure['error'])
            try:
                image = self.selector.select(city)
            except Exception as error:
                self.failures[key] = {'time': time.time(), 'error': str(error)}
                if cached:
                    return {**cached['image'], 'cached': True, 'stale': True}
                raise
            self.failures.pop(key, None)
            self.cache[key] = {'time': time.time(), 'image': image}
            temp = self.cache_path.with_suffix('.tmp')
            temp.write_text(json.dumps(self.cache, ensure_ascii=False))
            temp.replace(self.cache_path)
            return {**image, 'cached': False}


class Handler(SimpleHTTPRequestHandler):
    service = None

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, message, *args):
        # Avoid logging household coordinates from API query strings.
        if not self.path.startswith('/api/'):
            super().log_message(message, *args)

    def do_GET(self):
        parsed = urlsplit(self.path)
        if parsed.path == '/api/new-year-background':
            if self.headers.get('Sec-Fetch-Site') == 'cross-site':
                self.respond(403, {'error': 'Cross-site requests are not accepted'})
                return
            params = parse_qs(parsed.query)
            try:
                image = self.service.background(float(params['latitude'][0]), float(params['longitude'][0]))
                self.respond(200, image)
            except (ValueError, KeyError, IndexError):
                self.respond(400, {'error': 'Valid latitude and longitude are required'})
            except Exception as error:
                self.respond(503, {'error': str(error)})
            return
        # Serve only preview assets, never the venv, cache, or workspace files.
        if parsed.path not in ('/', '/demo.html', '/new-year-card.js', '/demo-clock.js', '/test/browser.html'):
            self.send_error(404)
            return
        if parsed.path == '/':
            self.path = '/demo.html'
        super().do_GET()

    def respond(self, status, body):
        payload = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        try:
            self.wfile.write(payload)
        except BrokenPipeError:
            pass


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8124)
    args = parser.parse_args()
    Handler.service = BackgroundService()
    ThreadingHTTPServer(('127.0.0.1', args.port), Handler).serve_forever()
