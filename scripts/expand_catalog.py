"""Build a licensed, optimized, offline city photo catalog from Commons categories.

One serial API client, cached responses, bounded image downloads, resumable output.
Run from the repository root with .venv/bin/python scripts/expand_catalog.py.
"""
from __future__ import annotations
import argparse
from collections import Counter
from html import unescape
from html.parser import HTMLParser
import io
import json
import math
from pathlib import Path
import re
import sys
import time
import unicodedata
from urllib.parse import urlencode, urlsplit
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from image_service import open_public
from PIL import Image, ImageOps
import geonamescache


class Text(HTMLParser):
    def __init__(self, html):
        super().__init__(); self.parts = []; self.feed(html or '')
    def handle_data(self, data): self.parts.append(data)
    def value(self): return ' '.join(' '.join(self.parts).split())


def plain(value): return Text(unescape(str(value or ''))).value()
def normalized(value): return ''.join(c for c in unicodedata.normalize('NFKD', value).casefold() if c.isalnum())
def distance(lat, lon, lat2, lon2):
    r = math.pi / 180
    a = math.sin((lat2-lat)*r/2)**2 + math.cos(lat*r)*math.cos(lat2*r)*math.sin((lon2-lon)*r/2)**2
    return 12742 * math.asin(math.sqrt(min(1, a)))


def optimize(data):
    with Image.open(io.BytesIO(data)) as original:
        original.load()
        image = ImageOps.exif_transpose(original).convert('RGB')
    if image.width < 1200 or image.height < 675 or not 1.1 <= image.width/image.height <= 2.13:
        raise ValueError('Not a sufficiently large landscape photograph')
    size = image.size
    image.thumbnail((1440, 1080), Image.Resampling.LANCZOS)
    if image.height < 675:
        raise ValueError('Image too panoramic')
    result = None
    for quality in (76, 70, 64, 58, 52):
        stream = io.BytesIO(); image.save(stream, 'WEBP', quality=quality, method=6)
        result = stream.getvalue()
        if len(result) <= 100 * 1024: break
    if len(result) > 155 * 1024:
        ratio = image.width / image.height
        width = max(1200, math.ceil(675 * ratio))
        image.thumbnail((width, math.ceil(width / ratio)), Image.Resampling.LANCZOS)
        for quality in (62, 54, 46):
            stream = io.BytesIO(); image.save(stream, 'WEBP', quality=quality, method=6)
            result = stream.getvalue()
            if len(result) <= 120 * 1024: break
        if len(result) > 155 * 1024: raise ValueError('Image cannot meet the package size budget')
    return result, image.size, size, quality


class Builder:
    def __init__(self, args):
        self.args = args
        self.cache = ROOT / '.build' / 'commons'; self.cache.mkdir(parents=True, exist_ok=True)
        self.api_count = 0; self.last_request = 0; self.interval = 3
        self.report = json.loads((ROOT / '.build' / 'catalog-report.json').read_text()) if (ROOT / '.build' / 'catalog-report.json').exists() else {'attempted': [], 'errors': [], 'started': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
        self.preflight_path = ROOT / '.build' / 'category-info.json'
        self.preflight = json.loads(self.preflight_path.read_text()) if self.preflight_path.exists() else {}
        self.catalog = json.loads((ROOT / 'city-catalog.json').read_text())
        self.catalog['version'] = 2
        self.rows = {str(c['geonames_id']): c for c in self.catalog['cities']}
        rejection_file = ROOT / 'catalog-rejections.json'
        self.rejected = {p['title'] for p in json.loads(rejection_file.read_text()).get('photos', [])} if rejection_file.exists() else set()
        self.rows = {key: city for key, city in self.rows.items() if city.get('photo_title') not in self.rejected}

    def request(self, params):
        self.api_count += 1
        if self.api_count > self.args.max_api: raise RuntimeError('API_BUDGET_REACHED')
        return json.loads(self.fetch('https://commons.wikimedia.org/w/api.php?' + urlencode(params), 3 * 1024 * 1024))

    def fetch(self, url, limit):
        for attempt in range(4):
            pause = self.interval - (time.monotonic() - self.last_request)
            if pause > 0: time.sleep(pause)
            self.last_request = time.monotonic()
            try:
                with open_public(url) as response: return response.read(limit)
            except HTTPError as error:
                if error.code != 429: raise
                try: wait = max(5, int(error.headers.get('Retry-After', '30')))
                except ValueError: wait = 30
                if wait > 60 or attempt == 3: raise RuntimeError('RATE_LIMIT_STOP Retry-After=' + str(wait)) from error
                self.interval = min(8, self.interval + 1)
                print(f'RATE LIMIT: waiting {wait}s; request interval {self.interval}s', flush=True)
                time.sleep(wait)

    def discover(self, categories):
        unknown = list(dict.fromkeys(c for c in categories if c not in self.preflight))
        for index in range(0, len(unknown), 50):
            batch = unknown[index:index+50]
            data = self.request({'action': 'query', 'format': 'json', 'prop': 'categoryinfo', 'titles': '|'.join(batch)})
            if data.get('error'): raise RuntimeError(str(data['error']))
            pages = data.get('query', {}).get('pages', {}).values()
            for page in pages:
                self.preflight[page['title']] = page.get('categoryinfo', {})
            self.preflight_path.write_text(json.dumps(self.preflight, ensure_ascii=False))
            print(f'DISCOVERY {min(index+50,len(unknown))}/{len(unknown)} categories', flush=True)

    def api(self, category):
        # Use a filename-safe encoding of the complete category, without hashing.
        filename = self.cache / (category.encode('utf-8').hex() + '.json')
        if filename.exists(): return json.loads(filename.read_text())
        if self.api_count >= self.args.max_api: raise RuntimeError('API_BUDGET_REACHED')
        params = {'action': 'query', 'format': 'json', 'generator': 'categorymembers',
            'gcmtitle': category, 'gcmtype': 'file|subcat', 'gcmlimit': '30',
            'gcmsort': 'timestamp', 'gcmdir': 'desc', 'prop': 'imageinfo|coordinates',
            'iiprop': 'url|size|mime|extmetadata', 'iiurlwidth': '1600'}
        data = self.request(params)
        if data.get('error'): raise RuntimeError(str(data['error'].get('code')))
        filename.write_text(json.dumps(data, ensure_ascii=False))
        return data

    def candidate(self, page, city):
        info = page.get('imageinfo', [{}])[0]; meta = info.get('extmetadata', {})
        title = page.get('title', '')
        if title.removeprefix('File:') in self.rejected: return None
        if info.get('mime') not in ('image/jpeg', 'image/png', 'image/webp'): return None
        w, h = info.get('width', 0), info.get('height', 0)
        if w < 1200 or h < 675 or not 1.1 <= w/h <= 2.13: return None
        description = plain(meta.get('ImageDescription', {}).get('value'))
        if re.search(r'\b(map|satellite|airport|diagram|painting|illustration|drawing|chart|locator|plan|battle|poster|scan|airfield)\b', title + ' ' + description, re.I): return None
        date = plain(meta.get('DateTimeOriginal', {}).get('value'))
        year = re.search(r'\b(18\d\d|19\d\d|20\d\d)\b', date)
        if year and int(year.group()) < 1980: return None
        if re.search(r'\b(18\d\d|19[0-7]\d)\b', title): return None
        license_name = plain(meta.get('LicenseShortName', {}).get('value'))
        if not re.fullmatch(r'CC BY(?:-SA)? [\d.]+|CC0(?: [\d.]+)?|Public domain', license_name, re.I): return None
        artist = plain(meta.get('Artist', {}).get('value'))
        if not artist: return None
        license_url = meta.get('LicenseUrl', {}).get('value', '').replace('http://', 'https://')
        if license_name == 'Public domain' and not license_url: license_url = 'https://creativecommons.org/publicdomain/mark/1.0/'
        if not license_url.startswith('https://creativecommons.org/'): return None
        for point in page.get('coordinates', []):
            if distance(city['latitude'], city['longitude'], point['lat'], point['lon']) > 65: return None
        categories = plain(meta.get('Categories', {}).get('value'))
        if re.search(r'paintings|maps of|drawings of|AI.generated', categories, re.I): return None
        return (info, {'photo_title': title.removeprefix('File:'), 'author': artist,
            'license': license_name, 'license_url': license_url, 'source': info['descriptionurl'],
            'original_url': info['url'], 'original_bytes': info.get('size', 0), 'photo_date': date,
            'description': description,
            'attribution': plain(meta.get('Attribution', {}).get('value')),
            'credit_details': plain(meta.get('Credit', {}).get('value')),
            'category': '', 'geographic_check': 'coordinates' if page.get('coordinates') else 'city aerial category'})

    def obtain(self, city):
        names = [city['name']]
        # English names used in Commons category titles.
        aliases = {'Washington, D.C.': 'Washington, D.C.', 'Dubai': 'Dubai', 'São Paulo': 'São Paulo', 'Mexico City': 'Mexico City'}
        if city['name'] in aliases: names = [aliases[city['name']]]
        roots = [f'Category:{kind} of {name}' for name in names for kind in ('Aerial photographs', 'Aerial views')]
        roots = [root for root in roots if self.preflight.get(root, {}).get('files', 0) or self.preflight.get(root, {}).get('subcats', 0)]
        seen = set()
        queue = [(name, 0) for name in roots]
        calls = 0
        while queue and calls < 5:
            category, depth = queue.pop(0)
            if category in seen: continue
            seen.add(category); calls += 1
            data = self.api(category)
            pages = list(data.get('query', {}).get('pages', {}).values())
            files = [p for p in pages if p.get('ns') == 6]
            # More recent dates and wider overview images before narrow detail views.
            def rank(page):
                i = page.get('imageinfo', [{}])[0]; m = i.get('extmetadata', {})
                title = page.get('title', '').lower()
                text = plain(m.get('DateTimeOriginal', {}).get('value'))
                yr = re.search(r'\b(20\d\d|19\d\d)\b', text)
                score = (int(yr.group()) if yr else 2000) / 100
                score += 60 if re.search(r'panoram|skyline|overview|cityscape|city cent|city view', title) else 0
                score += 20 if re.search(r'aerial|aérien|aérea', title) else 0
                score -= 60 if re.search(r'bridge|church|station|stadium|palace|castle|temple|tower|port|convention|exhibition|autódromo|autodrome|race track|arena|roof|airport', title) else 0
                score -= 20 if re.search(r'night|nocturn|noche|nuit', title) else 0
                return score
            files.sort(key=rank, reverse=True)
            attempted_files = 0
            for page in files:
                item = self.candidate(page, city)
                if not item: continue
                attempted_files += 1
                if attempted_files > 4: break
                info, metadata = item
                metadata['category'] = category
                # Small originals are already on the CDN; avoid generating a new
                # thumbnail when the source can be downloaded cheaply as-is.
                urls = ([info['url'], info.get('thumburl')] if info.get('size', 0) <= 8 * 1024 * 1024 else [info.get('thumburl'), info['url']])
                for url in dict.fromkeys(u for u in urls if u):
                    if url == info['url'] and info.get('size', 0) > 16 * 1024 * 1024: continue
                    try:
                        data = self.fetch(url, 16 * 1024 * 1024 + 1)
                        if len(data) > 16 * 1024 * 1024: continue
                        blob, size, original_size, quality = optimize(data)
                        metadata.update(download_bytes=len(data), original_dimensions=list(original_size), webp_quality=quality)
                        return blob, size, metadata
                    except Exception as error:
                        self.report['errors'].append({'city': city['name'], 'file': metadata['photo_title'], 'error': str(error)[:120]})
                        if isinstance(error, HTTPError) and error.code == 429:
                            raise RuntimeError('RATE_LIMIT_STOP Retry-After=' + str(error.headers.get('Retry-After', 'not supplied'))) from error
                        if 'RATE_LIMIT_STOP' in str(error): raise
                        if isinstance(error, ValueError): break
            if depth == 0:
                children = [p['title'] for p in pages if p.get('ns') == 14 and not re.search('historical|maps|paintings|19[0-7]', p['title'], re.I)]
                for child in children[:3]: queue.append((child, depth+1))
        return None

    def write(self):
        self.catalog['cities'] = list(self.rows.values())
        target = ROOT / 'city-catalog.json'
        temporary = target.with_suffix('.tmp')
        temporary.write_text(json.dumps(self.catalog, ensure_ascii=False, indent=2) + '\n')
        temporary.replace(target)
        (ROOT / '.build' / 'catalog-report.json').write_text(json.dumps(self.report, ensure_ascii=False, indent=2))

    def seed(self):
        for city in self.rows.values():
            path = ROOT / city['image']
            if path.suffix == '.webp': continue
            blob, size, original, quality = optimize(path.read_bytes())
            target = path.with_suffix('.webp'); target.write_bytes(blob)
            city.update(original_bytes=path.stat().st_size, original_dimensions=list(original),
                        image=str(target.relative_to(ROOT)), width=size[0], height=size[1],
                        webp_quality=quality, optimized_bytes=len(blob))
        self.write()

    def run(self):
        self.seed()
        cache = geonamescache.GeonamesCache()
        all_cities = list(cache.get_cities().values())
        countries = cache.get_countries()
        ranked = sorted(all_cities, key=lambda c: c['population'], reverse=True)
        capitals = []
        for code, country in countries.items():
            target = normalized(country.get('capital', ''))
            matches = [c for c in ranked if c['countrycode'] == code and normalized(c['name']) == target]
            if matches: capitals.append(matches[0])
        # Interleave capitals and the world's largest cities for broad coverage.
        candidates = []
        for index in range(max(len(capitals), len(ranked))):
            if index < len(capitals): candidates.append(capitals[index])
            if index < len(ranked): candidates.append(ranked[index])
        visited, names = set(), set()
        selected = []
        for city in candidates:
            key = str(city['geonameid']); name = normalized(city['name'])
            if key in visited or name in names: continue
            visited.add(key); names.add(name)
            if len(visited) > self.args.candidates: break
            selected.append(city)
        self.discover([f'Category:{kind} of {city["name"]}' for city in selected for kind in ('Aerial photographs', 'Aerial views')])
        visited = set()
        for city in selected:
            key = str(city['geonameid']); visited.add(key)
            if key in self.rows: continue
            total = sum((ROOT / c['image']).stat().st_size for c in self.rows.values())
            if len(self.rows) >= self.args.target or total > self.args.budget_mb * 1024**2: break
            try:
                found = self.obtain(city)
                self.report['attempted'].append({'geonames_id': city['geonameid'], 'name': city['name'], 'found': bool(found)})
                if found:
                    blob, size, metadata = found
                    slug = re.sub('[^a-z0-9]+', '-', unicodedata.normalize('NFKD', city['name']).encode('ascii', 'ignore').decode().lower()).strip('-')
                    filename = f'assets/cities/{slug}-{key}.webp'
                    (ROOT / filename).write_bytes(blob)
                    row = {'geonames_id': city['geonameid'], 'name': city['name'], 'country': city['countrycode'],
                        'latitude': city['latitude'], 'longitude': city['longitude'], 'radius_km': 25,
                        'image': filename, 'width': size[0], 'height': size[1], 'optimized_bytes': len(blob),
                        'credit': f"{metadata['photo_title']} · {metadata['author']} · {metadata['license']}", **metadata}
                    self.rows[key] = row
                    print(f"ADDED {len(self.rows):3} | {city['countrycode']} | {city['name']} | {len(blob)//1024} KiB", flush=True)
                elif len(visited) % 10 == 0:
                    print(f"PROGRESS tried={len(visited)} cities={len(self.rows)} api={self.api_count}", flush=True)
                self.write()
            except Exception as error:
                self.report['errors'].append({'city': city['name'], 'error': str(error)[:160]})
                self.write()
                print(f"SKIP {city['name']}: {error}", flush=True)
                if 'API_BUDGET' in str(error) or 'RATE_LIMIT_STOP' in str(error): break
        self.report.update(api_calls=self.api_count, cities=len(self.rows), countries=len({c['country'] for c in self.rows.values()}))
        self.write()
        print('FINISHED', self.report['cities'], 'cities in', self.report['countries'], 'countries', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--target', type=int, default=400)
    parser.add_argument('--candidates', type=int, default=800)
    parser.add_argument('--budget-mb', type=int, default=40)
    parser.add_argument('--max-api', type=int, default=1800)
    Builder(parser.parse_args()).run()
