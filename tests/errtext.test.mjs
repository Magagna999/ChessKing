import test from 'node:test';
import assert from 'node:assert/strict';
import { errKey } from '../extension/errtext.js';

test('errKey: errori API e di rete diventano messaggi chiari', () => {
  assert.equal(errKey({ status: 404 }), 'err.404');
  assert.equal(errKey({ status: 403 }), 'err.limit');
  assert.equal(errKey({ status: 429 }), 'err.limit');
  assert.equal(errKey({ status: 503 }), 'err.server');
  assert.equal(errKey(new TypeError('Failed to fetch')), 'err.net');
  assert.equal(errKey(new Error('altro')), null);
  assert.equal(errKey(null), null);
});
