require('dotenv').config();

const config = require('./config');
const createServer = require('./createServer');
const connectDB = require('./db');
const Contact = require('./models/Contact');

const { server } = createServer();

(async () => {
  try {
    await connectDB();
    console.log('MongoDB connected');
    await Contact.syncIndexes();
    console.log('Contact indexes synced');

    server.listen(config.port, () => {
      console.log(`Listening on port ${config.port}`);
    });
  } catch (e) {
    console.error('Startup failure:', e.message);
    process.exit(1);
  }
})();
