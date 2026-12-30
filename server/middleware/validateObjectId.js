const mongoose = require('mongoose');

// Returns 400 instead of crashing when :id is not a valid MongoDB ObjectId.
function validateObjectId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: `Invalid id: "${req.params.id}"` });
  }
  return next();
}

module.exports = validateObjectId;
