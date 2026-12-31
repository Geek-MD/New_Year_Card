import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.HTMLElement = class {};
globalThis.customElements = { get: () => true };
globalThis.window = {};
const { countdown, newYearInstant, resolveLanguage, TRANSLATIONS, validateConfig, safeUrl, formatDuration, selectCatalogCity, cityDistance } = await import('../new-year-card.js');
const { createDemoClock } = await import('../demo-clock.js');
const { readFile } = await import('node:fs/promises');
const catalog = JSON.parse(await readFile(new URL('../city-catalog.json', import.meta.url), 'utf8'));

test('bundled catalog selects city from HA coordinates and refuses unrelated cities', () => {
  assert.equal(validateConfig({}).image_provider, 'local');
  assert.equal(selectCatalogCity(catalog, -33.4489, -70.6693).name, 'Santiago');
  assert.equal(selectCatalogCity(catalog, 40.7128, -74.0060).name, 'New York City');
  assert.equal(selectCatalogCity(catalog, 0, -150), null);
  assert.equal(selectCatalogCity(catalog, 0, 0), null);
  assert.throws(() => selectCatalogCity(catalog, NaN, 0));
  const cities = [{ ...catalog.cities[0], name: 'Farther', latitude: -33.5 }, catalog.cities[0]];
  assert.equal(selectCatalogCity({ cities }, -33.45694, -70.64827).name, 'Santiago');
  assert.equal(cityDistance(-33.45694, -70.64827, catalog.cities[0]), 0);
});

test('bundled WebP photos have declared dimensions, credits and bounded size', async () => {
  for (const city of catalog.cities) {
    const bytes = await readFile(new URL('../' + city.image, import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    const chunk = bytes.toString('ascii', 12, 16);
    let size;
    if (chunk === 'VP8 ') size = [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
    else if (chunk === 'VP8X') size = [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
    else if (chunk === 'VP8L') { const bits = bytes.readUInt32LE(21); size = [1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff)]; }
    assert.deepEqual(size, [city.width, city.height]);
    assert.ok(bytes.length <= 155 * 1024);
    assert.ok(city.width >= 1200 && city.height >= 675 && city.credit && city.source && city.license_url);
  }
});

test('preview uses real time by default and does not reset the countdown on updates', () => {
  let now = Date.parse('2026-12-30T19:00:00Z');
  const clock = createDemoClock('countdown', 'America/Santiago', () => now);
  assert.equal(clock(), now);
  assert.deepEqual(countdown(clock(), 'America/Santiago').values, [1, 8, 0, 0]);
  now += 3600000;
  assert.deepEqual(countdown(clock(), 'America/Santiago').values, [1, 7, 0, 0]);
  const refreshed = createDemoClock('countdown', 'America/Santiago', () => now);
  assert.equal(refreshed(), clock());
});

test('test scenes are explicit and target the upcoming New Year dynamically', () => {
  let now = Date.parse('2029-12-30T19:00:00Z');
  const clock = createDemoClock('transition', 'America/Santiago', () => now);
  assert.deepEqual(countdown(clock(), 'America/Santiago').values, [0, 0, 0, 10]);
  assert.equal(countdown(clock(), 'America/Santiago').year, 2030);
  now += 10000;
  assert.equal(countdown(clock(), 'America/Santiago').celebrating, true);
  assert.equal(countdown(createDemoClock('celebration', 'America/Santiago', () => now)(), 'America/Santiago').celebrating, true);
});

test('New Year midnight uses the HA zone including fractional offsets and southern DST', () => {
  for (const [zone, instant] of [
    ['UTC', '2027-01-01T00:00:00Z'],
    ['America/Santiago', '2027-01-01T03:00:00Z'],
    ['America/New_York', '2027-01-01T05:00:00Z'],
    ['Europe/Madrid', '2026-12-31T23:00:00Z'],
    ['Asia/Kathmandu', '2026-12-31T18:15:00Z'],
    ['Pacific/Kiritimati', '2026-12-31T10:00:00Z'],
    ['Pacific/Honolulu', '2027-01-01T10:00:00Z'],
    ['Australia/Sydney', '2026-12-31T13:00:00Z']
  ]) assert.equal(newYearInstant(2027, zone), Date.parse(instant), zone);
});

test('counts down across midnight, holds celebration after refresh, then advances year', () => {
  const midnight = newYearInstant(2027, 'America/Santiago');
  assert.deepEqual(countdown(midnight - 1500, 'America/Santiago').values, [0, 0, 0, 2]);
  assert.deepEqual(countdown(midnight - 1, 'America/Santiago').values, [0, 0, 0, 1]);
  assert.equal(countdown(midnight, 'America/Santiago').celebrating, true);
  assert.equal(countdown(midnight + 12 * 3600000, 'America/Santiago').year, 2027);
  assert.equal(countdown(midnight + 86400000 - 1, 'America/Santiago').celebrating, true);
  const after = countdown(midnight + 86400000, 'America/Santiago');
  assert.equal(after.celebrating, false);
  assert.equal(after.year, 2028);
  assert.ok(after.values[0] > 300);
});

test('supports leap years and configurable celebration duration', () => {
  assert.deepEqual(countdown(Date.parse('2028-01-02T00:00:00Z'), 'UTC').values, [365, 0, 0, 0]);
  assert.equal(countdown(Date.parse('2027-01-01T00:30:00Z'), 'UTC', .5).celebrating, false);
});

test('languages support regional HA settings and fallback', () => {
  assert.equal(resolveLanguage('es-CL').text.happy, 'Feliz Año Nuevo');
  assert.equal(resolveLanguage('pt_BR').text.happy, 'Feliz Ano Novo');
  assert.equal(resolveLanguage('zh-Hant').text.happy, '新年快乐');
  assert.equal(resolveLanguage('ar').text.happy, 'Happy New Year');
  assert.equal(resolveLanguage('not a locale').locale, 'en');
  for (const dictionary of Object.values(TRANSLATIONS)) {
    assert.ok(dictionary.before.includes('{time}'));
    assert.equal(dictionary.units.length, 4);
    for (const key of ['happy', 'loading', 'empty', 'error', 'retry']) assert.ok(dictionary[key]);
  }
});

test('countdown sentences use native singulars, plurals and conjunctions', () => {
  assert.equal(formatDuration([0, 0, 0, 1], 'es'), '1 segundo');
  assert.equal(formatDuration([0, 0, 1, 2], 'es'), '1 minuto y 2 segundos');
  assert.equal(formatDuration([0, 0, 0, 1], 'en'), '1 second');
});

test('configuration rejects invalid coordinates, unsafe sources, and missing keys', () => {
  assert.throws(() => validateConfig({ latitude: 10 }));
  assert.throws(() => validateConfig({ latitude: NaN, longitude: 0 }));
  assert.throws(() => validateConfig({ latitude: 91, longitude: 0 }));
  assert.throws(() => validateConfig({ image_provider: 'maptiler' }));
  assert.throws(() => validateConfig({ image_provider: 'custom', image_url: 'javascript:alert(1)' }));
  assert.throws(() => validateConfig({ time_zone: 'No/SuchZone' }));
  assert.throws(() => validateConfig({ celebration_hours: -1 }));
  assert.equal(validateConfig({ image_provider: 'custom', image_url: '/local/city.jpg' }).height, 420);
  assert.equal(validateConfig({ latitude: 0, longitude: 0 }).latitude, 0);
  for (const source of ['//evil.com/pic', '/\\evil.com/pic', 'http://example.com/pic', 'https://user:pass@example.com', 'data:image/svg+xml,a']) assert.equal(safeUrl(source, true), '', source);
});
