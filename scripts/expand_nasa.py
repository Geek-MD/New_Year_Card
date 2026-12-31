"""Supplement local city photographs with explicitly identified NASA/ISS views.

Bulk discovery minimizes search traffic. Only JSC ISS records with matching city
and country, no third-party credit, and no restricted-rights notice are used.
"""
from __future__ import annotations
import json
import re
import time
from pathlib import Path
from urllib.parse import urlencode
import sys
import unicodedata
import io
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from image_service import open_public
from scripts.expand_catalog import optimize
import geonamescache

POLICY = 'https://www.nasa.gov/nasa-brand-center/images-and-media/'


def fold(value):
    value = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode().lower()
    return ' '.join(re.sub('[^a-z0-9]+', ' ', value).split())


def us_subject(city, text, same_named, states):
    """A US state name is not evidence for a same-named town elsewhere."""
    if city['countrycode'] != 'US': return city
    options = same_named.get(fold(city['name']), [city])
    matching = []
    for option in options:
        code = option['admin1code']
        state = fold(states.get(code, {}).get('name', ''))
        if state and re.search(r'\b' + re.escape(state) + r'\b', text): matching.append(option)
        elif code == 'DC' and 'washington d c' in text: matching.append(option)
    if matching: return max(matching, key=lambda c: c['population'])
    if len(options) > 1 or fold(city['name']) in ('washington', 'aurora'): return None
    return city


def named_city_subject(name, title):
    """Reject river/province mentions which happen to share a city name."""
    name, title = fold(name), fold(title)
    if re.search(r'\b' + re.escape(name) + r' (river|province|state|region)\b', title): return False
    if name == 'quebec' and 'montreal quebec' in title and 'quebec city' not in title: return False
    return True


class NasaBuilder:
    def __init__(self):
        self.cache = ROOT / '.build/nasa'; self.cache.mkdir(parents=True, exist_ok=True)
        self.last_request = 0
        self.catalog = json.loads((ROOT / 'city-catalog.json').read_text())
        self.rows = {str(c['geonames_id']): c for c in self.catalog['cities']}
        self.rejected = {p['title'] for p in json.loads((ROOT / 'catalog-rejections.json').read_text())['photos']}
        self.rows = {k: c for k, c in self.rows.items() if c.get('photo_title') not in self.rejected}
        g = geonamescache.GeonamesCache(); countries = g.get_countries(); states = g.get_us_states()
        self.states, self.same_named_us = states, {}
        for city in g.get_cities().values():
            if city['countrycode'] == 'US': self.same_named_us.setdefault(fold(city['name']), []).append(city)
        primary = {}
        for city in sorted(g.get_cities().values(), key=lambda c: c['population'], reverse=True):
            primary.setdefault((city['countrycode'], fold(city['name'])), city)
        capital_ids = set()
        for code, country in countries.items():
            name = fold(country.get('capital', ''))
            possible = [c for c in primary.values() if c['countrycode'] == code and (fold(c['name']) == name or fold(c['name']).startswith(name + ' '))]
            if possible: capital_ids.add(max(possible, key=lambda c: c['population'])['geonameid'])
        self.places = [c for c in primary.values() if c['population'] >= 100000 or c['geonameid'] in capital_ids]
        allowed_ids = {str(c['geonameid']) for c in self.places}
        for city in self.places:
            if city['countrycode'] == 'US': allowed_ids.update(str(c['geonameid']) for c in self.same_named_us.get(fold(city['name']), []))
        self.rows = {key: c for key, c in self.rows.items() if c.get('provider') != 'NASA/JSC' or key in allowed_ids}
        normalized_rows = {}
        all_cities = g.get_cities()
        for key, row in self.rows.items():
            if row.get('provider') == 'NASA/JSC' and row['country'] == 'US':
                city = all_cities.get(str(row['geonames_id']))
                if not city: continue
                resolved = us_subject(city, fold(row.get('photo_title', '') + ' ' + row.get('credit_details', '')), self.same_named_us, states)
                if not resolved: continue
                key = str(resolved['geonameid'])
                row.update(geonames_id=resolved['geonameid'], name=resolved['name'], latitude=resolved['latitude'], longitude=resolved['longitude'])
            normalized_rows[key] = row
        self.rows = normalized_rows
        self.patterns = []
        country_aliases = {'US': ['united states', 'usa', 'u s'], 'GB': ['england', 'united kingdom', 'scotland', 'wales', 'britain'],
                           'TR': ['turkey', 'turkiye'], 'KR': ['south korea', 'republic of korea'], 'CZ': ['czechia', 'czech republic'],
                           'AE': ['united arab emirates', 'u a e'], 'RU': ['russia', 'russian federation'],
                           'VN': ['vietnam', 'viet nam'], 'CI': ['ivory coast', 'cote d ivoire']}
        adjectives = {'CA': 'canadian', 'DE': 'german', 'ES': 'spanish', 'FR': 'french', 'IT': 'italian',
                      'NL': 'dutch', 'SE': 'swedish', 'NO': 'norwegian', 'RU': 'russian', 'BR': 'brazilian',
                      'AR': 'argentine', 'IN': 'indian', 'CN': 'chinese', 'JP': 'japanese', 'TR': 'turkish',
                      'IR': 'iranian', 'IQ': 'iraqi', 'EG': 'egyptian', 'PE': 'peruvian', 'CL': 'chilean',
                      'CO': 'colombian', 'MX': 'mexican', 'ET': 'ethiopian', 'NG': 'nigerian', 'ID': 'indonesian',
                      'MY': 'malaysian', 'KZ': 'kazakh', 'UZ': 'uzbek', 'PK': 'pakistani', 'BD': 'bangladeshi',
                      'VN': 'vietnamese', 'CH': 'swiss', 'AT': 'austrian', 'BG': 'bulgarian', 'UA': 'ukrainian',
                      'PT': 'portuguese', 'GR': 'greek', 'DZ': 'algerian', 'MA': 'moroccan', 'TN': 'tunisian'}
        for code, adjective in adjectives.items(): country_aliases.setdefault(code, []).append(adjective)
        for city in self.places:
            name = fold(city['name'])
            aliases = [name]
            if name in ('new york city', 'mexico city', 'kuwait city', 'ho chi minh city'): aliases.append(name[:-5])
            historical = {'ho chi minh city': ['saigon'], 'kolkata': ['calcutta'], 'chennai': ['madras'],
                          'mumbai': ['bombay'], 'bengaluru': ['bangalore'], 'kyiv': ['kiev'],
                          'chittagong': ['chattogram'], 'yangon': ['rangoon'],
                          'saint petersburg': ['st petersburg'], 'ulaanbaatar': ['ulan bator'],
                          'addis ababa': ['addis abeba']}
            aliases.extend(historical.get(name, []))
            countries_for_city = [fold(countries[city['countrycode']]['name'])] + country_aliases.get(city['countrycode'], [])
            if city['countrycode'] == 'US' and city['admin1code'] in states:
                countries_for_city.append(fold(states[city['admin1code']]['name']))
            self.patterns.append((city, [re.compile(r'\b' + re.escape(a) + r'\b') for a in aliases], countries_for_city))

    def fetch(self, url, limit=2 * 1024 * 1024):
        pause = 1 - (time.monotonic() - self.last_request)
        if pause > 0: time.sleep(pause)
        self.last_request = time.monotonic()
        with open_public(url) as response: return response.read(limit)

    def discover(self):
        items = {}
        for term in ('city', 'metropolitan', 'capital', 'urban'):
          for page in range(1, 27):
            path = self.cache / f'{term}-search-{page}.json'
            if path.exists(): data = json.loads(path.read_text())
            else:
                url = 'https://images-api.nasa.gov/search?' + urlencode({'q': term, 'media_type': 'image', 'center': 'JSC', 'page_size': 100, 'page': page})
                try: data = json.loads(self.fetch(url))
                except Exception as error:
                    print(f'NASA search stopped: {error}', flush=True); break
                path.write_text(json.dumps(data))
            for item in data.get('collection', {}).get('items', []):
                record = item.get('data', [{}])[0]
                if self.eligible(record): items[record['nasa_id']] = item
            print(f'NASA discovery {term} page {page}: {len(items)} eligible records', flush=True)
            if page * 100 >= data.get('collection', {}).get('metadata', {}).get('total_hits', 0): break
        grouped = {}
        for item in items.values():
            data = item['data'][0]; title = fold(data.get('title', '')); text = fold(data.get('title', '') + ' ' + data.get('description', ''))
            for city, names, countries in self.patterns:
                if not any(p.search(title) for p in names): continue
                if not named_city_subject(city['name'], title): continue
                if city['countrycode'] == 'US':
                    city = us_subject(city, text, self.same_named_us, self.states)
                    if not city: continue
                    countries = ['united states', 'usa', 'u s', fold(self.states.get(city['admin1code'], {}).get('name', ''))]
                    countries = [c for c in countries if c]
                if not any(re.search(r'\b' + re.escape(c) + r'\b', text) for c in countries): continue
                key = str(city['geonameid'])
                if key in self.rows and self.rows[key].get('provider') != 'NASA/JSC': continue
                if fold(city['name']) in ('aurora', 'mobile', 'orange', 'nice', 'victoria'):
                    name = fold(city['name'])
                    if f'city of {name}' not in text and not any(f'{name} {c}' in text for c in countries): continue
                # Require the place to be the subject, not a remote city "far left".
                grouped.setdefault(key, (city, []))[1].append(item)
        return grouped

    @staticmethod
    def eligible(record):
        if not re.fullmatch(r'iss\d{3}e\d+', record.get('nasa_id', '').lower()) or record.get('center') != 'JSC': return False
        if record.get('media_type') != 'image': return False
        text = str(record).lower()
        if re.search(r'copyright|©|jaxa|roscosmos|\besa\b|\bcsa\b|canadian space agency|\bcnes\b|\bdlr\b|\bcnsa\b|courtesy of|false.color|infrared|composite|mosaic|illustration|map shows|smoke|wildfire|hurricane|eruption|\bflood|september 11|terrorist|solar array|docked|spacecraft \(left\)|window frame|black and white|lens flare', text): return False
        credit = re.search(r'credit:\s*([^\n]+)', record.get('description', ''), re.I)
        if credit and not credit.group(1).strip().lower().startswith('nasa'): return False
        return True

    def write(self):
        self.catalog['cities'] = list(self.rows.values())
        target = ROOT / 'city-catalog.json'; temporary = target.with_suffix('.tmp')
        temporary.write_text(json.dumps(self.catalog, ensure_ascii=False, indent=2) + '\n'); temporary.replace(target)

    def run(self):
        grouped = self.discover()
        self.rows = {key: c for key, c in self.rows.items() if c.get('provider') != 'NASA/JSC' or key in grouped}
        self.write()
        print(f'NASA matching places: {len(grouped)}', flush=True)
        completed = []
        for key, (city, items) in sorted(grouped.items(), key=lambda row: row[1][0]['population'], reverse=True):
            if len(self.rows) >= 400 or sum((ROOT/c['image']).stat().st_size for c in self.rows.values()) >= 40 * 1024**2: break
            def rank(item):
                d = item['data'][0]; text = (d.get('title', '') + ' ' + d.get('description', '')).lower()
                return (30 if not re.search(r'night|city lights|at \d[^.]{0,20}a\.m\.', text) else 0) + int(d.get('date_created', '2000')[:4]) / 100
            items.sort(key=rank, reverse=True)
            current = self.rows.get(key)
            current_item = next((item for item in items if item['data'][0]['title'] == (current or {}).get('photo_title')), None)
            if current_item and rank(items[0]) - rank(current_item) < 10: continue
            for item in items[:5]:
                d = item['data'][0]
                if d.get('title') in self.rejected: continue
                if current and d['title'] == current.get('photo_title'): break
                try:
                    manifest = self.cache / (d['nasa_id'] + '-assets.json')
                    if manifest.exists(): assets = json.loads(manifest.read_text())
                    else:
                        assets = json.loads(self.fetch(item['href'])); manifest.write_text(json.dumps(assets))
                    assets = [url.replace('http://images-assets.nasa.gov/', 'https://images-assets.nasa.gov/') for url in assets]
                    urls = [url for url in assets if url.endswith('~large.jpg')] or [url for url in assets if url.endswith('~orig.jpg')]
                    if not urls: continue
                    blob = self.fetch(urls[0], 16 * 1024 * 1024 + 1)
                    if len(blob) > 16 * 1024 * 1024: continue
                    with Image.open(io.BytesIO(blob)) as original_image:
                        exif = original_image.getexif()
                        rights = str(exif.get(33432, '')) + ' ' + str(exif.get(315, ''))
                        if re.search(r'jaxa|\besa\b|roscosmos|\bcnes\b|\bdlr\b|all rights reserved', rights, re.I): continue
                        if exif.get(33432) and 'nasa' not in str(exif[33432]).lower(): continue
                    encoded, size, original, quality = optimize(blob)
                    path = f'assets/cities/nasa-{key}.webp'; (ROOT/path).write_bytes(encoded)
                    credit_match = re.search(r'Credit:\s*(NASA[^<\n]+)', d.get('description', ''), re.I)
                    creator = credit_match.group(1).strip().rstrip('.') if credit_match else 'NASA / ISS Expedition crew'
                    self.rows[key] = {'geonames_id': city['geonameid'], 'name': city['name'], 'country': city['countrycode'],
                        'latitude': city['latitude'], 'longitude': city['longitude'], 'radius_km': 25,
                        'image': path, 'width': size[0], 'height': size[1], 'optimized_bytes': len(encoded),
                        'photo_title': d['title'], 'author': creator, 'source': item['href'], 'original_url': urls[0],
                        'license': 'NASA imagery; public domain in the United States, subject to NASA media guidelines',
                        'license_url': POLICY, 'photo_date': d.get('date_created', ''), 'view_type': 'orbital', 'provider': 'NASA/JSC',
                        'original_bytes': len(blob), 'original_dimensions': list(original), 'webp_quality': quality,
                        'credit': f"{d['title']} · {creator} · NASA media guidelines · Vista orbital",
                        'credit_details': d.get('description', ''), 'geographic_check': 'city named in title and country/state named in caption'}
                    self.write(); completed.append(key)
                    print(f"NASA ADDED {len(self.rows):3} | {city['countrycode']} | {city['name']} | {len(encoded)//1024} KiB", flush=True)
                    break
                except Exception as error:
                    print(f"NASA SKIP {city['name']}: {type(error).__name__}: {str(error)[:100]}", flush=True)
        self.write()
        (self.cache / 'import-summary.json').write_text(json.dumps({'added_city_ids': completed, 'matching_city_count': len(grouped)}))
        print('NASA FINISHED', len(completed), 'added;', len(self.rows), 'total cities', flush=True)


if __name__ == '__main__': NasaBuilder().run()
