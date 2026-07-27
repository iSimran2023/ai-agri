const authService = require('./auth.service');

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const result = await authService.loginAdmin(email, password);
    res.json({ success: true, data: result, error: null, message: 'Login successful' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    res.json({ success: true, data: { user: req.user }, error: null, message: 'Authenticated user' });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, me };
