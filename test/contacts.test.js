const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let ctx, alice, bob;
before(async () => {
  ctx = await h.setup();
  alice = await h.register('alice');
  bob = await h.register('bob');
  const a = h.api(alice);
  await a.post('/api/contacts', h.contact('Abdelrahman Gamal', { tags: ['work'], category: 'work', isFavorite: true }));
  await a.post('/api/contacts', h.contact('Sara (Home)', { category: 'family' }));
  await a.post('/api/contacts', h.contact('Omar Hassan'));
  await h.api(bob).post('/api/contacts', h.contact('Abdelrahman Bob'));
});
after(() => ctx.teardown());

const names = (res) => res.body.contacts.map((c) => c.name).sort();

// SCR-4 finding 2: partial names must match, also when name and search are both sent.
test('search matches part of a name', async () => {
  const res = await h.api(alice).get('/api/contacts?search=abdel');
  assert.equal(res.status, 200);
  assert.deepEqual(names(res), ['Abdelrahman Gamal']);
});

test('name and search sent together still match a partial name', async () => {
  const res = await h.api(alice).get('/api/contacts?name=abdel&search=abdel');
  assert.deepEqual(names(res), ['Abdelrahman Gamal']);
});

test('search never returns another user\'s contacts', async () => {
  const res = await h.api(alice).get('/api/contacts?search=Bob');
  assert.deepEqual(names(res), []);
});

// SCR-4 finding 3: search text is literal, not a regex.
test('regex metacharacters in search do not cause a 500', async () => {
  for (const q of ['(', '[', '*', '\\']) {
    const res = await h.api(alice).get(`/api/contacts?search=${encodeURIComponent(q)}&name=${encodeURIComponent(q)}`);
    assert.equal(res.status, 200, `query ${q}`);
  }
});

test('a parenthesis in search matches literally', async () => {
  const res = await h.api(alice).get('/api/contacts?search=' + encodeURIComponent('(Home)'));
  assert.deepEqual(names(res), ['Sara (Home)']);
});

test('a dot does not act as a wildcard', async () => {
  const res = await h.api(alice).get('/api/contacts?name=' + encodeURIComponent('S.ra'));
  assert.deepEqual(names(res), []);
});

// Low-level findings: favorites and category endpoints returned all contacts under Express 5.
test('/favorites returns only favorites', async () => {
  const res = await h.api(alice).get('/api/contacts/favorites');
  assert.deepEqual(names(res), ['Abdelrahman Gamal']);
});

test('/categories/:category returns only that category', async () => {
  const res = await h.api(alice).get('/api/contacts/categories/family');
  assert.deepEqual(names(res), ['Sara (Home)']);
});

test('CORS allows PATCH', async () => {
  const res = await h.request(h.app)
    .options('/api/contacts/x/favorite')
    .set('Origin', 'http://localhost:4200')
    .set('Access-Control-Request-Method', 'PATCH');
  assert.match(res.headers['access-control-allow-methods'], /PATCH/);
});

test('adding tags beyond ten is rejected, not silently cut', async () => {
  const a = h.api(alice);
  const created = await a.post('/api/contacts', h.contact('Tagged'));
  const add = Array.from({ length: 11 }, (_, i) => `t${i}`);
  const res = await a.patch(`/api/contacts/${created.body._id}/tags`, { add });
  assert.equal(res.status, 400);
});

test('an admin can filter by userId', async () => {
  const jwt = require('jsonwebtoken');
  const { jwtSecret } = require('../src/config');
  const bobId = JSON.parse(Buffer.from(bob.split('.')[1], 'base64url')).id;
  const admin = jwt.sign({ id: '000000000000000000000001', username: 'root', role: 'admin' }, jwtSecret);
  const res = await h.api(admin).get(`/api/contacts?userId=${bobId}`);
  assert.deepEqual(names(res), ['Abdelrahman Bob']);
});

test('requests without a token are rejected', async () => {
  const res = await h.request(h.app).get('/api/contacts');
  assert.equal(res.status, 401);
});

test('a token signed with another secret is rejected', async () => {
  const forged = require('jsonwebtoken').sign({ id: 'x', role: 'admin' }, 'x'.repeat(40));
  const res = await h.api(forged).get('/api/contacts');
  assert.equal(res.status, 401);
});
