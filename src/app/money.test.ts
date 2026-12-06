import test from 'node:test';
import assert from 'node:assert/strict';
import { rupeesToPaise, paiseToRupeesText } from './money';

test('rupeesToPaise parses valid amounts without floats', () => {
  assert.equal(rupeesToPaise('135'), 13500);
  assert.equal(rupeesToPaise('135.50'), 13550);
  assert.equal(rupeesToPaise('0.01'), 1);
  assert.equal(rupeesToPaise('  ₹1,250.75 '), 125075);
});

test('rupeesToPaise rejects invalid amounts', () => {
  assert.equal(rupeesToPaise(''), null);
  assert.equal(rupeesToPaise('abc'), null);
  assert.equal(rupeesToPaise('-5'), null);
  assert.equal(rupeesToPaise('12.345'), null);
  assert.equal(rupeesToPaise('99999999999'), null);
});

test('paiseToRupeesText round-trips through the parser', () => {
  for (const paise of [0, 1, 99, 100, 13550, 125075]) {
    assert.equal(rupeesToPaise(paiseToRupeesText(paise)), paise);
  }
  assert.equal(paiseToRupeesText(null), '');
  assert.equal(paiseToRupeesText(undefined), '');
});
