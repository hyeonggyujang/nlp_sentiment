import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUsd, formatUsd } from '../src/shared/money.js';
test('USD cents are exact beyond Number safe integer range', () => {
  assert.equal(parseUsd('900719925474099.93'), 90071992547409993n);
  assert.equal(formatUsd(parseUsd('900719925474099.93')), '$900,719,925,474,099.93');
  assert.equal(parseUsd('-0.01'), -1n);
  assert.equal(parseUsd('1.2'), 120n);
});
test('rejects unsupported fractional precision and ambiguous amounts', () => {
  for (const value of ['1.001', '1e3', 'NaN', '', ' 1.00', '1,000.00', '.5'])
    assert.throws(() => parseUsd(value));
});
