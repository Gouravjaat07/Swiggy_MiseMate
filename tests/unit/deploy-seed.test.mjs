// Deploy-seed guard + catalogue diff unit tests. No database required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertDeploySeedAllowed } from '../../scripts/seed-guards.mjs';
import { resolveCampusAnchor, seededOffset, expectedCatalogSeedKeys } from '../../scripts/catalog-seed.mjs';
import { diffSeeded } from '../../scripts/verify-catalog.mjs';

const PROD_URI = 'mongodb+srv://user:pass@cluster.example.net/swiggy_misemate_prod?retryWrites=true&w=majority';
const TEST_URI = 'mongodb://127.0.0.1:27017/swiggy_misemate_test';

test('deploy guard requires exact target match plus confirmation', () => {
  const base = { nodeEnv: 'production', mongodbUri: PROD_URI, dbName: '', mongodbUriTest: TEST_URI };
  assert.throws(() => assertDeploySeedAllowed(base), /CATALOG_SEED_TARGET/);
  assert.throws(() => assertDeploySeedAllowed({ ...base, target: 'wrong_db', confirm: 'I-UNDERSTAND' }), /CATALOG_SEED_TARGET/);
  assert.throws(() => assertDeploySeedAllowed({ ...base, target: 'swiggy_misemate_prod' }), /CATALOG_SEED_CONFIRM/);
  assert.equal(
    assertDeploySeedAllowed({ ...base, target: 'swiggy_misemate_prod', confirm: 'I-UNDERSTAND' }),
    'swiggy_misemate_prod',
  );
});

test('deploy guard always refuses the test database and test env', () => {
  assert.throws(() => assertDeploySeedAllowed({
    nodeEnv: 'production', mongodbUri: TEST_URI, mongodbUriTest: TEST_URI,
    target: 'swiggy_misemate_test', confirm: 'I-UNDERSTAND',
  }), /MONGODB_URI_TEST|test database/);
  assert.throws(() => assertDeploySeedAllowed({
    nodeEnv: 'test', mongodbUri: PROD_URI, target: 'swiggy_misemate_prod', confirm: 'I-UNDERSTAND',
  }), /NODE_ENV=test/);
  assert.throws(() => assertDeploySeedAllowed({
    nodeEnv: 'production', mongodbUri: '', target: 'x', confirm: 'I-UNDERSTAND',
  }), /MONGODB_URI/);
});

test('campus anchor defaults safely and validates overrides', () => {
  assert.deepEqual(resolveCampusAnchor({}), { lat: 18.5204, lng: 73.8567 });
  assert.deepEqual(
    resolveCampusAnchor({ DEMO_CAMPUS_LAT: '28.14', DEMO_CAMPUS_LNG: '77.32' }),
    { lat: 28.14, lng: 77.32 },
  );
  assert.throws(() => resolveCampusAnchor({ DEMO_CAMPUS_LAT: '28.14' }), /DEMO_CAMPUS_LAT\/LNG/);
  assert.throws(() => resolveCampusAnchor({ DEMO_CAMPUS_LAT: 'nope', DEMO_CAMPUS_LNG: '77.32' }), /DEMO_CAMPUS_LAT\/LNG/);
  assert.throws(() => resolveCampusAnchor({ DEMO_CAMPUS_LAT: '95', DEMO_CAMPUS_LNG: '77.32' }), /DEMO_CAMPUS_LAT\/LNG/);
});

test('seeded offsets are deterministic per anchor', () => {
  const a = { lat: 18.5204, lng: 73.8567 };
  assert.deepEqual(seededOffset('k', 's', a), seededOffset('k', 's', a));
  assert.notDeepEqual(seededOffset('k', 's', a), seededOffset('k', 's', { lat: 28.14, lng: 77.32 }));
});

test('diffSeeded reports missing, extra and changed records', () => {
  const exp = [
    { seedKey: 'a', name: 'A', pricePaise: 100 },
    { seedKey: 'b', name: 'B', pricePaise: 200 },
  ];
  const act = [
    { seedKey: 'a', name: 'A', pricePaise: 150 },
    { seedKey: 'c', name: 'C', pricePaise: 300 },
  ];
  const d = diffSeeded(exp, act, ['name', 'pricePaise']);
  assert.deepEqual(d.missing, ['b']);
  assert.deepEqual(d.extra, ['c']);
  assert.deepEqual(d.changed, [{ seedKey: 'a', fields: ['pricePaise'] }]);
  assert.equal(d.ok, false);
  assert.equal(diffSeeded(exp, exp, ['name', 'pricePaise']).ok, true);
});

test('expected catalogue inventory matches the curated dataset', () => {
  const keys = expectedCatalogSeedKeys();
  assert.equal(keys.restaurants.length, 18);
  assert.equal(keys.items.length, 90);
  assert.equal(keys.slots.length, 14);
  assert.equal(keys.coupons.length, 3);
  assert.equal(keys.pickups.length, 3);
  assert.ok(keys.items.includes('menu:v2:mm-rajma-chawal'));
  assert.ok(keys.restaurants.includes('restaurant:v2:misemate-kitchen'));
});
