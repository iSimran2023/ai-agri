function errorHandler(err, req, res, next) {
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    data: null,
    error: err.name || 'InternalServerError',
    message: err.message || 'Something went wrong',
  });
}

module.exports = errorHandler;
