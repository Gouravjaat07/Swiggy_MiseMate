import test from 'node:test';
import assert from 'node:assert/strict';
import { courierFraction, mapCoverageFor, parseMapPoint, parseOsrmGeometry, pointAlong } from './mapModel';

test('parseMapPoint accepts valid lat/lng objects', () => {
  assert.deepEqual(parseMapPoint({ lat: 18.5204, lng: 73.8567 }), { lat: 18.5204, lng: 73.8567 });
  assert.deepEqual(parseMapPoint({ lat: -90, lng: -180 }), { lat: -90, lng: -180 });
  assert.deepEqual(parseMapPoint({ lat: 90, lng: 180 }), { lat: 90, lng: 180 });
});

test('parseMapPoint rejects null, strings and out-of-range values', () => {
  assert.equal(parseMapPoint(null), null);
  assert.equal(parseMapPoint(undefined), null);
  assert.equal(parseMapPoint({}), null);
  assert.equal(parseMapPoint({ lat: '18.5', lng: '73.8' }), null);
  assert.equal(parseMapPoint({ lat: Number.NaN, lng: 73.8 }), null);
  assert.equal(parseMapPoint({ lat: 18.5, lng: Number.POSITIVE_INFINITY }), null);
  assert.equal(parseMapPoint({ lat: 95, lng: 200 }), null);
  assert.equal(parseMapPoint({ lat: 18.5 }), null);
});

test('parseMapPoint repairs swapped lat/lng only when the swap is valid', () => {
  // Direct reading invalid (lat 100 out of range), swapped reading valid.
  assert.deepEqual(parseMapPoint({ lat: 100, lng: 18.5204 }), { lat: 18.5204, lng: 100 });
  // Both readings invalid: no repair possible.
  assert.equal(parseMapPoint({ lat: 200, lng: 300 }), null);
});

test('parseMapPoint accepts GeoJSON-order [lng, lat] tuples', () => {
  assert.deepEqual(parseMapPoint([73.8567, 18.5204]), { lat: 18.5204, lng: 73.8567 });
  assert.equal(parseMapPoint([18.5204]), null);
  assert.equal(parseMapPoint(['73.8', '18.5']), null);
});

test('mapCoverageFor distinguishes full, partial and missing points', () => {
  const p = { lat: 18.5, lng: 73.8 };
  assert.equal(mapCoverageFor(p, p), 'full');
  assert.equal(mapCoverageFor(p, null), 'origin-only');
  assert.equal(mapCoverageFor(null, p), 'destination-only');
  assert.equal(mapCoverageFor(null, null), 'none');
});

test('courierFraction is deterministic per status', () => {
  assert.equal(courierFraction('CONFIRMED'), 0.05);
  assert.equal(courierFraction('PREPARING'), 0.15);
  assert.equal(courierFraction('READY'), 0.35);
  assert.equal(courierFraction('PICKED_UP'), 0.65);
  assert.equal(courierFraction('DELIVERED'), 1);
  assert.equal(courierFraction('CANCELLED'), 0);
  assert.equal(courierFraction('PAYMENT_PENDING'), 0);
  assert.equal(courierFraction('BOGUS'), 0);
});

test('pointAlong interpolates and clamps along the polyline', () => {
  const line: Array<[number, number]> = [[0, 0], [0, 10]];
  assert.deepEqual(pointAlong(line, 0), [0, 0]);
  assert.deepEqual(pointAlong(line, 1), [0, 10]);
  assert.deepEqual(pointAlong(line, 0.5), [0, 5]);
  assert.deepEqual(pointAlong(line, -2), [0, 0]);
  assert.deepEqual(pointAlong(line, 9), [0, 10]);
  assert.deepEqual(pointAlong([], 0.5), [0, 0]);
  assert.deepEqual(pointAlong([[3, 4]], 0.5), [3, 4]);
  // Multi-segment: midpoint of an L-shape falls on the second segment.
  assert.deepEqual(pointAlong([[0, 0], [0, 10], [10, 10]], 0.75), [5, 10]);
});

test('parseOsrmGeometry converts valid road geometry to lat/lng', () => {
  const data = { routes: [{ geometry: { coordinates: [[73.8, 18.5], [73.81, 18.51]] } }] };
  assert.deepEqual(parseOsrmGeometry(data), [[18.5, 73.8], [18.51, 73.81]]);
});

test('parseOsrmGeometry rejects failures and malformed geometry', () => {
  assert.equal(parseOsrmGeometry(null), null);
  assert.equal(parseOsrmGeometry({}), null);
  assert.equal(parseOsrmGeometry({ routes: [] }), null);
  assert.equal(parseOsrmGeometry({ routes: [{ geometry: { coordinates: [[73.8, 18.5]] } }] }), null);
  assert.equal(parseOsrmGeometry({ routes: [{ geometry: { coordinates: [['x', 18.5], [73.8, 18.5]] } }] }), null);
  assert.equal(parseOsrmGeometry({ routes: [{ geometry: { coordinates: [[300, 18.5], [73.8, 18.5]] } }] }), null);
  assert.equal(parseOsrmGeometry({ routes: [{}] }), null);
});
