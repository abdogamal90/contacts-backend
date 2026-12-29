const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const h = require('./helpers');
const { jwtSecret } = require('../src/config');

let ctx;
before(async () => { ctx = await h.setup(); });
after(() => ctx.teardown());

test('register then login returns a token', async () => {
  assert.ok(await h.register('carol'));
  const res = await h.request(h.app).post('/api/auth/login').send({ username: 'carol', password: 'secret123' });
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
});

test('register without an email is rejected', async () => {
  const res = await h.request(h.app).post('/api/auth/register').send({ username: 'noemail', password: 'secret123' });
  assert.equal(res.status, 400);
});

// SCR-4 finding 6: the token carries the username, so a rename must return a fresh one.
test('renaming returns a token with the new username', async () => {
  const token = await h.register('dave');
  const res = await h.api(token).put('/api/user/username', { username: 'david' });
  assert.equal(res.status, 200);
  assert.equal(res.body.username, 'david');
  assert.equal(jwt.verify(res.body.token, jwtSecret).username, 'david');
  const profile = await h.api(res.body.token).get('/api/user/profile');
  assert.equal(profile.body.username, 'david');
});

test('renaming to a taken username is a 409', async () => {
  await h.register('erin');
  const token = await h.register('frank');
  const res = await h.api(token).put('/api/user/username', { username: 'erin' });
  assert.equal(res.status, 409);
});
