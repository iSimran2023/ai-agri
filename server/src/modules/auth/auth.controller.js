const authService = require('./auth.service');

const authController = {
  login: async (req, res) => {
    const { email, password } = req.body;
    const result = await authService.login(email, password);

    res.json({
      success: true,
      data: result,
      error: null,
      message: 'Login successful',
    });
  },

  me: async (req, res) => {
    const data = await authService.me(req.user.id);
    res.json({ success: true, data, error: null, message: 'Profile fetched' });
  },

  changePassword: async (req, res) => {
    await authService.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword);
    res.json({ success: true, data: null, error: null, message: 'Password updated' });
  },
};

module.exports = authController;
