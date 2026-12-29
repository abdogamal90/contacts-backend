const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let ctx;
before(async () => { ctx = await h.setup(); });
after(() => ctx.teardown());

const nextEvent = (socket, ms = 1500) =>
  new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    socket.once('editingStatusChanged', (e) => { clearTimeout(t); resolve(e); });
  });

// SCR-4 finding 4: editing events must reach only the contact's owner.
test('editing events reach the owner but not other users', async () => {
  const aliceToken = await h.register('gina');
  const bobToken = await h.register('hank');
  const created = await h.api(aliceToken).post('/api/contacts', h.contact('Private Person'));
  const contactId = created.body._id;

  const aliceTab1 = await h.connectSocket(ctx.url, aliceToken);
  const aliceTab2 = await h.connectSocket(ctx.url, aliceToken);
  const bobSocket = await h.connectSocket(ctx.url, bobToken);

  const seenByTab2 = nextEvent(aliceTab2);
  const seenByBob = nextEvent(bobSocket, 800);
  aliceTab1.emit('startEditing', { contactId });

  assert.deepEqual(await seenByTab2, { contactId, isEditing: true, username: 'gina' });
  assert.equal(await seenByBob, null);

  // Bob cannot clear Alice's lock, nor start editing her contact.
  const stillLocked = nextEvent(aliceTab2, 800);
  bobSocket.emit('stopEditing', { contactId });
  bobSocket.emit('startEditing', { contactId });
  assert.equal(await stillLocked, null);

  const released = nextEvent(aliceTab2);
  aliceTab1.disconnect();
  assert.equal((await released).isEditing, false);
  aliceTab2.disconnect();
  bobSocket.disconnect();
});

test('a socket without a valid token cannot connect', async () => {
  await assert.rejects(h.connectSocket(ctx.url, 'nope'), /Invalid or expired token/);
});
