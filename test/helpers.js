const crypto = require('crypto');

// Must run before ../src/config is first required.
process.env.JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
process.env.MONGO_URL =
  process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/contacts_test';
process.env.MONGO_URL = process.env.MONGO_URL.replace(
  /\/([^/?]*)(\?|$)/,
  `/${crypto.randomBytes(4).toString('hex')}_contacts_test$2`
);

const mongoose = require('mongoose');
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');
const app = require('../src/app');
const createServer = require('../src/createServer');
const Contact = require('../src/models/Contact');
const User = require('../src/models/User');

async function setup() {
  await mongoose.connect(process.env.MONGO_URL);
  await Contact.syncIndexes();
  await User.syncIndexes();
  const { server, io } = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    url,
    async teardown() {
      io.close();
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    },
  };
}

async function register(username, extra = {}) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username, password: 'secret123', email: `${username}@example.com`, ...extra });
  return res.body.token;
}

const api = (token) => ({
  get: (p) => request(app).get(p).set('Authorization', `Bearer ${token}`),
  post: (p, b) => request(app).post(p).set('Authorization', `Bearer ${token}`).send(b),
  put: (p, b) => request(app).put(p).set('Authorization', `Bearer ${token}`).send(b),
  patch: (p, b) => request(app).patch(p).set('Authorization', `Bearer ${token}`).send(b),
});

const contact = (name, extra = {}) => ({
  name,
  phone: '+201001234567',
  address: '12 Nile Street, Cairo',
  ...extra,
});

function connectSocket(url, token) {
  return new Promise((resolve, reject) => {
    const s = ioClient(url, { auth: { token }, transports: ['websocket'] });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}

module.exports = { setup, register, api, contact, connectSocket, request, app };
