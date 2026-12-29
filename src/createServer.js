const http = require('http');
const socketIo = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('./config');
const app = require('./app');
const initSocket = require('./socketHandler');

function createServer() {
  const server = http.createServer(app);
  const io = socketIo(server, {
    cors: { origin: config.corsOrigins },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));

    try {
      socket.user = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
      return next();
    } catch (_error) {
      return next(new Error('Invalid or expired token'));
    }
  });

  initSocket(io, app);
  return { server, io };
}

module.exports = createServer;
