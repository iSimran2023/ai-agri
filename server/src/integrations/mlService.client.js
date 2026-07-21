const axios = require('axios');
const env = require('../config/env');

const mlServiceClient = axios.create({
  baseURL: env.mlServiceUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

module.exports = mlServiceClient;
