// 404 for any URL that does not match a route.
function notFound(req, res) {
  res.status(404).json({ message: 'Route not found', path: req.originalUrl });
}

// Last middleware in server.js: anything that reaches here becomes a JSON error.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Broken JSON in the request body (thrown by express.json()).
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }
  console.error(err);
  return res.status(500).json({
    message: 'Server error',
    ...(process.env.NODE_ENV !== 'production' && { error: err.message }),
  });
}

module.exports = { notFound, errorHandler };
