function notFound(req, res) {
  res.status(404).json({
    success: false,
    data: null,
    error: 'NotFound',
    message: `Route ${req.originalUrl} not found`,
  });
}

module.exports = notFound;
