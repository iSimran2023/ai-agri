const axios = require('axios');
const env = require('../config/env');
const logger = require('../utils/logger');
const AppError = require('../utils/AppError');

// Retries are cheap here: every ML call is a pure read, so replaying one is safe.
// Anything that mutates must opt out with `{ retry: false }` on the request config.
const MAX_RETRIES = 2;
const BASE_BACKOFF_MS = 200;

const mlServiceClient = axios.create({
  baseURL: env.mlServiceUrl,
  timeout: env.mlServiceTimeoutMs,
  headers: { 'Content-Type': 'application/json' },
});

function isRetryable(error) {
  if (error.config && error.config.retry === false) return false;
  // No response at all: DNS, refused connection, or our own timeout firing.
  if (!error.response) return true;
  const status = error.response.status;
  return status === 429 || status >= 500;
}

mlServiceClient.interceptors.response.use(undefined, async (error) => {
  const config = error.config || {};
  config.retryCount = config.retryCount || 0;

  if (isRetryable(error) && config.retryCount < MAX_RETRIES) {
    config.retryCount += 1;
    // Exponential backoff with jitter so a restarting ML service does not get
    // hit by every Express worker on the same tick.
    const delay = BASE_BACKOFF_MS * 2 ** (config.retryCount - 1) * (1 + Math.random());
    logger.info(`ML retry ${config.retryCount}/${MAX_RETRIES} ${config.url} in ${Math.round(delay)}ms`);
    await new Promise((resolve) => setTimeout(resolve, delay));
    return mlServiceClient(config);
  }

  // Translate transport-level failures into the app's error shape once, here,
  // so no caller has to know what an axios error looks like.
  if (!error.response) {
    if (error.code === 'ECONNABORTED') {
      logger.error('ML service timed out:', error.message);
      throw new AppError('Prediction service timed out', 504, 'Timeout');
    }
    logger.error('ML service unreachable:', error.code || error.message);
    throw new AppError('Prediction service is unavailable', 503, 'ServiceUnavailable');
  }

  const { status, data } = error.response;
  const detail = (data && (data.detail || data.message)) || 'Prediction service error';

  if (status === 404) throw new AppError(detail, 404, 'NotFound');
  if (status === 422 || status === 400) throw new AppError(detail, 400, 'ValidationError');
  if (status === 504) throw new AppError(detail, 504, 'Timeout');

  logger.error(`ML service returned ${status}:`, detail);
  throw new AppError('Prediction service error', 502, 'BadGateway');
});

module.exports = mlServiceClient;
