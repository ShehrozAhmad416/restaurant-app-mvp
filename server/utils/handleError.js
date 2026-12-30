// Used in every controller's catch block: turns known Mongoose/Mongo errors
// into the right HTTP status instead of a generic 500.
function handleError(res, error) {
  if (error.name === 'ValidationError') {
    const messages = Object.values(error.errors).map((e) => e.message);
    return res.status(400).json({ message: messages.join('. '), errors: messages });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for ${error.path}` });
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue || {})[0] || 'field';
    return res.status(409).json({ message: `That ${field} is already in use` });
  }
  console.error(error);
  return res.status(500).json({ message: 'Server error', error: error.message });
}

module.exports = handleError;
