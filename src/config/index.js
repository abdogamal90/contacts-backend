const crypto = require('crypto');

const MIN_JWT_SECRET_LENGTH = 32;

// SHA-256 of the JWT secret that was committed to git history. Only the hash is kept so the
// value is never written to the repository again; a deploy still using it refuses to start.
const REVOKED_JWT_SECRET_HASHES = ['a892ba14c9e7d96833d793261d0d30440ed6e049915082f721c036d361b81d83'];

function loadConfig(env = process.env) {
  const jwtSecret = (env.JWT_SECRET || '').trim();
  // Railway / Atlas templates sometimes use DATABASE_URL or MONGODB_URI instead of MONGO_URL
  const mongoUrl = (env.MONGO_URL || env.MONGODB_URI || env.DATABASE_URL || '').trim();
  const missing = [];
  if (!jwtSecret) missing.push('JWT_SECRET');
  if (!mongoUrl) {
    missing.push('MONGO_URL (or MONGODB_URI / DATABASE_URL)');
  }
  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
        'In Railway: open the service that runs this Docker image → Variables → add them → click Apply / save, then Redeploy. ' +
        'Purple or pending rows are not live until applied. This image does not include .env.'
    );
  }

  if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters. ` +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
    );
  }
  const hash = crypto.createHash('sha256').update(jwtSecret).digest('hex');
  if (REVOKED_JWT_SECRET_HASHES.includes(hash)) {
    throw new Error(
      'JWT_SECRET is a value that was leaked in git history and has been revoked. Set a newly generated secret (see SECURITY.md).'
    );
  }

  const port = parseInt(env.PORT || '8000', 10);
  const nodeEnv = env.NODE_ENV || 'development';
  const corsOrigins = (env.FRONTEND_ORIGINS || 'http://localhost:4200')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return { jwtSecret, mongoUrl, port, nodeEnv, corsOrigins };
}

module.exports = loadConfig();
module.exports.loadConfig = loadConfig;
