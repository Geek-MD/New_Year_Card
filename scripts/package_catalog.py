"""Validate, document, visually index, and package the optimized local catalog."""
from pathlib import Path
import argparse
import json
import statistics
import zipfile
import hashlib
import shutil
from urllib.parse import urlsplit
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]


def write_previews(rows):
    previews = ROOT / '.build/previews'; previews.mkdir(parents=True, exist_ok=True)
    try: font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 16)
    except OSError: font = ImageFont.load_default()
    paths = []
    for start in range(0, len(rows), 48):
        group = rows[start:start+48]
        sheet = Image.new('RGB', (1920, 190 * ((len(group)+5)//6)), '#172030'); draw = ImageDraw.Draw(sheet)
        for index, city in enumerate(group):
            with Image.open(ROOT / city['image']) as image:
                image.thumbnail((310, 155))
                x, y = index % 6 * 320, index // 6 * 190
                sheet.paste(image, (x, y)); draw.text((x+3, y+158), f'{city["geonames_id"]} {city["name"][:25]}', font=font, fill='white')
        path = previews / f'cities-{start//48+1:02}.jpg'
        sheet.save(path)
        paths.append(path)
    return paths


def run(review_only=False):
    catalog = json.loads((ROOT / 'city-catalog.json').read_text())
    if review_only:
        for path in write_previews(catalog['cities']): print(path)
        return
    rejected = {p['title'] for p in json.loads((ROOT / 'catalog-rejections.json').read_text()).get('photos', [])}
    rows = [c for c in catalog['cities'] if c.get('photo_title') not in rejected]
    ids, sizes, identical, unique_files = set(), [], {}, {}
    for city in rows:
        assert city['geonames_id'] not in ids, 'Duplicate city'
        ids.add(city['geonames_id'])
        path = ROOT / city['image']
        with Image.open(path) as image:
            image.verify()
        with Image.open(path) as image:
            assert image.format == 'WEBP' and image.size == (city['width'], city['height'])
            assert image.width >= 1200 and image.height >= 675
        assert path.stat().st_size <= 155 * 1024
        if city.get('provider') == 'NASA/JSC':
            assert city.get('view_type') == 'orbital'
            assert urlsplit(city['source']).hostname == 'images-assets.nasa.gov'
            assert city['license_url'] == 'https://www.nasa.gov/nasa-brand-center/images-and-media/'
        else:
            assert city['source'].startswith('https://commons.wikimedia.org/')
            assert city['license_url'].startswith('https://creativecommons.org/')
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if digest in identical:
            city['image'] = identical[digest]
        else:
            identical[digest] = city['image']
            unique_files[city['image']] = city
            sizes.append(path.stat().st_size)
    catalog['cities'] = rows
    catalog['version'] = 3
    catalog['optimization'] = {'format': 'WebP', 'max_width': 1440, 'max_image_bytes': 155 * 1024,
                               'modifications': 'Resized, EXIF orientation applied, converted to WebP; CSS crop and dark overlay at display time'}
    (ROOT / 'city-catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n')
    stats = {'cities': len(rows), 'images': len(unique_files), 'countries': len({c['country'] for c in rows}),
             'optimized_bytes': sum(sizes), 'mean_image_bytes': round(statistics.mean(sizes)),
             'median_image_bytes': statistics.median(sizes), 'max_image_bytes': max(sizes),
             'source_file_bytes': sum(c.get('original_bytes', 0) for c in unique_files.values()),
             'orbital_photographs': sum(c.get('view_type') == 'orbital' for c in rows),
             'commons_photographs': sum(c.get('provider') != 'NASA/JSC' for c in rows)}
    (ROOT / 'catalog-stats.json').write_text(json.dumps(stats, indent=2) + '\n')
    credits = ['# Fotografías incluidas', '',
        'Las fotografías fueron redimensionadas, orientadas según EXIF y convertidas a WebP. La tarjeta puede recortarlas visualmente y superponer una capa oscura. Cada foto conserva sus condiciones de uso; estas no sustituyen las del código. Las vistas orbitales NASA/ISS se identifican individualmente y se enlazan a las condiciones de NASA, sin atribuirles una licencia Creative Commons que no consta en el origen.', '',
        'Coordenadas e identificadores: [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Coberturas circulares aproximadas añadidas al catálogo; no son límites municipales.', '',
        f'Colección: {len(rows)} ciudades en {stats["countries"]} países/territorios, con {len(unique_files)} imágenes únicas. Las fechas y los créditos se indican por archivo. Varias ciudades de una misma área metropolitana pueden compartir una fotografía que las muestre.', '']
    for city in sorted(rows, key=lambda c: (c['country'], c['name'])):
        title = city.get('photo_title') or city['credit'].split(' · ')[0]
        credits.extend([f'## {city["name"]} ({city["country"]})', '', f'- Archivo: `{city["image"]}`',
            f'- Obra: [{title}]({city["source"]})', f'- Crédito: {city["credit"]}',
            f'- Licencia: [{city.get("license", "CC BY-SA 4.0")}]({city["license_url"]})',
            f'- Fecha declarada en origen: {city.get("photo_date") or "ver ficha original"}',
            '- Modificaciones: redimensionada y convertida a WebP; recorte visual y capa oscura al mostrarla.'])
        if city.get('attribution'): credits.append('- Atribución adicional: ' + city['attribution'])
        if city.get('credit_details'): credits.append('- Procedencia/crédito adicional: ' + city['credit_details'])
        credits.append('')
    (ROOT / 'assets/cities/CREDITS.md').write_text('\n'.join(line.rstrip() for line in credits))
    coverage = ['# Cobertura del catálogo', '', f'{len(rows)} ciudades · {stats["countries"]} países/territorios · {sum(sizes)/1e6:.2f} MB en imágenes WebP.', '',
                '| Ciudad | País | GeoNames | Radio aproximado | Imagen |', '| --- | --- | --- | --- | --- |']
    for city in sorted(rows, key=lambda c: (c['country'], c['name'])):
        coverage.append(f'| {city["name"]} | {city["country"]} | {city["geonames_id"]} | {city["radius_km"]} km | {city["width"]} × {city["height"]} |')
    (ROOT / 'docs/catalog-coverage.md').write_text('\n'.join(coverage) + '\n')
    # HACS/Marketplace installs this complete directory, including nested images.
    # The entry point matches the repository name and is distinct from the root
    # development module, so discovery cannot select an incomplete source tree.
    dist = ROOT / 'dist'; dist.mkdir(exist_ok=True)
    distribution = {'New_Year_Card.js': ROOT / 'new-year-card.js',
                    'city-catalog.json': ROOT / 'city-catalog.json',
                    'LICENSE': ROOT / 'LICENSE',
                    'assets/cities/CREDITS.md': ROOT / 'assets/cities/CREDITS.md'}
    distribution.update({name: ROOT / name for name in unique_files})
    for stale in dist.rglob('*.webp'):
        if str(stale.relative_to(dist)) not in distribution: stale.unlink()
    for name, source in distribution.items():
        target = dist / name; target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
    write_previews(rows)
    release = ROOT / 'release'; release.mkdir(exist_ok=True)
    files = [ROOT / 'new-year-card.js', ROOT / 'city-catalog.json', ROOT / 'catalog-stats.json', ROOT / 'README.md', ROOT / 'CHANGELOG.md', ROOT / 'LICENSE', ROOT / 'assets/cities/CREDITS.md']
    files += [ROOT / name for name in unique_files]
    files += sorted((ROOT / 'docs').glob('*.md'))
    files.append(ROOT / 'docs/previews/new-year-celebration.jpg')
    with zipfile.ZipFile(release / 'new-year-card-local.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
        for path in files: archive.write(path, Path('new-year-card') / path.relative_to(ROOT))
    with zipfile.ZipFile(release / 'new-year-card-local.zip') as archive: assert archive.testzip() is None
    with zipfile.ZipFile(release / 'New_Year_Card.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
        for name, source in distribution.items(): archive.write(source, name)
    with zipfile.ZipFile(release / 'New_Year_Card.zip') as archive: assert archive.testzip() is None
    print(json.dumps({**stats, 'zip_bytes': (release / 'new-year-card-local.zip').stat().st_size}, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--review-only', action='store_true')
    run(parser.parse_args().review_only)
