async function ping(req, res, next) {
  try {
    res.json({ success: true, data: { admin: req.user }, error: null, message: 'Admin access confirmed' });
  } catch (err) {
    next(err);
  }
}

module.exports = { ping };
