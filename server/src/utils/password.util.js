const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 10;

const passwordUtil = {
  hash: (plainPassword) => bcrypt.hash(plainPassword, SALT_ROUNDS),
  compare: (plainPassword, hash) => bcrypt.compare(plainPassword, hash),
};

module.exports = passwordUtil;
