const { test } = require('node:test');
const assert = require('node:assert/strict');
require('./helpers');
const { loadConfig } = require('../src/config');

const base = { MONGO_URL: 'mongodb://127.0.0.1/x' };

// SCR-4 finding 1: the committed JWT secret must not be usable.
test('rejects a missing JWT_SECRET', () => {
  assert.throws(() => loadConfig({ ...base }), /JWT_SECRET/);
});

test('rejects a JWT_SECRET shorter than 32 characters', () => {
  assert.throws(() => loadConfig({ ...base, JWT_SECRET: 'short-secret' }), /at least 32/);
});

test('accepts a generated 96-character secret', () => {
  const cfg = loadConfig({ ...base, JWT_SECRET: 'a1b2c3d4'.repeat(12) });
  assert.equal(cfg.jwtSecret.length, 96);
});
