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
};

module.exports = authController;
