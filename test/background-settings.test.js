import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.HTMLElement = class {};
globalThis.customElements = { get: () => true };
globalThis.window = {};
const { backgroundConfig, dashboardContext, findCardPath, saveDashboardBackground, CARD_VERSION } = await import('../new-year-card.js');

function fixture() {
  const card = { type: 'custom:new-year-card', height: 490, grid_options: { columns: 12 } };
  const dashboard = { title: 'Home', views: [{ sections: [{ cards: [{ type: 'vertical-stack', cards: [card, { ...card }] }] }] }] };
  let stored = structuredClone(dashboard), writes = 0, reads = 0;
  const lovelace = {
    mode: 'storage', urlPath: 'family-dashboard', config: dashboard, rawConfig: dashboard,
    saveConfig: async next => { writes++; stored = structuredClone(next); lovelace.config = lovelace.rawConfig = next; }
  };
  const hass = { user: { is_admin: true }, callWS: async request => {
    reads++; assert.deepEqual(request, { type: 'lovelace/config', url_path: 'family-dashboard', force: false });
    return structuredClone(stored);
  } };
  const element = { parentNode: { host: { lovelace } } };
  return { card, dashboard, lovelace, hass, element, context: dashboardContext(element, card),
    get stored() { return stored; }, set stored(value) { stored = value; },
    get writes() { return writes; }, get reads() { return reads; } };
}

test('background override and reset preserve card options and discard obsolete photo attribution', () => {
  const original = Object.freeze({ type: 'custom:new-year-card', height: 420, image_provider: 'custom', image_url: '/local/old.jpg', image_credit: 'Old author', image_credit_url: 'https://example.com/old', image_license_url: 'https://example.com/license' });
  const next = backgroundConfig(original, ' https://example.com/new.webp ');
  assert.equal(next.image_url, 'https://example.com/new.webp');
  assert.equal(next.height, 420);
  assert.equal(next.image_provider, 'custom');
  assert.equal(next.image_credit, undefined);
  assert.equal(backgroundConfig(original, original.image_url).image_credit, 'Old author');
  assert.deepEqual(backgroundConfig(original, ''), { type: 'custom:new-year-card', height: 420 });
  assert.equal(original.image_url, '/local/old.jpg');
  for (const url of ['javascript:alert(1)', 'http://example.com/x.jpg', '//example.com/x', '/\\example.com/x', '/local/bad\n.jpg']) assert.throws(() => backgroundConfig(original, url), /invalid/);
});

test('card identity locates the correct duplicate inside sections and stacks; ambiguous clones are refused', () => {
  const f = fixture();
  assert.deepEqual(findCardPath(f.dashboard, f.card), ['views', 0, 'sections', 0, 'cards', 0, 'cards', 0]);
  assert.throws(() => findCardPath(f.dashboard, structuredClone(f.card)), /unavailable/);
  assert.equal(f.context.lovelace, f.lovelace);
  assert.throws(() => dashboardContext({ preview: true }, f.card), /previewMode/);
  f.lovelace.mode = 'yaml';
  assert.throws(() => dashboardContext(f.element, f.card), /yamlMode/);
});

test('saving writes only the selected card to the shared HA dashboard and another device reads it', async () => {
  const f = fixture(), before = structuredClone(f.dashboard);
  const next = await saveDashboardBackground(f.hass, f.context, '/local/family.webp');
  assert.equal(f.writes, 1);
  assert.equal(f.reads, 1);
  assert.equal(next.image_url, '/local/family.webp');
  assert.equal(f.stored.views[0].sections[0].cards[0].cards[0].image_provider, 'custom');
  assert.deepEqual(f.stored.views[0].sections[0].cards[0].cards[1], before.views[0].sections[0].cards[0].cards[1]);
  assert.deepEqual(f.dashboard, before);
  assert.equal((await f.hass.callWS({ type: 'lovelace/config', url_path: 'family-dashboard', force: false })).views[0].sections[0].cards[0].cards[0].image_url, '/local/family.webp');
  const context = dashboardContext(f.element, f.lovelace.config.views[0].sections[0].cards[0].cards[0]);
  const reset = await saveDashboardBackground(f.hass, context, '');
  assert.deepEqual(reset, before.views[0].sections[0].cards[0].cards[0]);
});

test('settings cannot save for non-admins, YAML dashboards, failed requests, or stale local state', async () => {
  let f = fixture(); f.hass.user.is_admin = false;
  await assert.rejects(saveDashboardBackground(f.hass, f.context, '/local/x.jpg'), /adminOnly/);
  assert.equal(f.reads, 0); assert.equal(f.writes, 0);
  f = fixture(); f.lovelace.mode = 'yaml';
  await assert.rejects(saveDashboardBackground(f.hass, f.context, '/local/x.jpg'), /yamlMode/);
  assert.equal(f.writes, 0);
  f = fixture(); f.dashboard.title = 'Changed locally';
  await assert.rejects(saveDashboardBackground(f.hass, f.context, '/local/x.jpg'), /conflict/);
  assert.equal(f.reads, 0); assert.equal(f.writes, 0);
  f = fixture(); f.lovelace.saveConfig = async () => { throw new Error('backend denied'); };
  await assert.rejects(saveDashboardBackground(f.hass, f.context, '/local/x.jpg'), /backend denied/);
  assert.equal(f.stored.views[0].sections[0].cards[0].cards[0].image_url, undefined);
});

test('concurrent remote edits and card moves are refused instead of overwritten', async () => {
  for (const mutate of [config => { config.title = 'Edited on another device'; }, config => { config.views[0].sections[0].cards = []; }]) {
    const f = fixture(); mutate(f.stored);
    await assert.rejects(saveDashboardBackground(f.hass, f.context, '/local/x.jpg'), /conflict/);
    assert.equal(f.writes, 0);
  }
});

test('runtime and package metadata use the same feature version', async () => {
  const { readFile } = await import('node:fs/promises');
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(CARD_VERSION, pkg.version);
});
