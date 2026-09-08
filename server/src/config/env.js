require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: process.env.PORT || 5000,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    name: process.env.DB_NAME || 'agri_market',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  mlServiceUrl: process.env.ML_SERVICE_URL || 'http://localhost:8000',
  mlServiceTimeoutMs: Number(process.env.ML_SERVICE_TIMEOUT_MS) || 5000,
  predictionCacheTtlMs: Number(process.env.PREDICTION_CACHE_TTL_MS) || 5 * 60 * 1000,
};

if (!env.jwt.secret) {
  throw new Error('JWT_SECRET environment variable is required');
}

module.exports = env;
