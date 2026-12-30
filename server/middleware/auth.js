const jwt = require('jsonwebtoken');
const User = require('../models/User');

// protect: reads "Authorization: Bearer <token>", verifies it and puts the user in req.user.
async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Not authorised: no token. Send "Authorization: Bearer <token>".' });
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      const message = err.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Not authorised: invalid token.';
      return res.status(401).json({ message });
    }

    const user = await User.findById(payload.id); // password is excluded by the schema (select: false)
    if (!user) return res.status(401).json({ message: 'Not authorised: user no longer exists.' });

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

// managerOnly: must run after protect. Lets the request through only for managers.
function managerOnly(req, res, next) {
  if (req.user?.role !== 'manager') {
    return res.status(403).json({ message: 'Forbidden: managers only.' });
  }
  return next();
}

// customerOnly: placing orders and booking tables is for customers.
function customerOnly(req, res, next) {
  if (req.user?.role !== 'customer') {
    return res.status(403).json({ message: 'Forbidden: customers only.' });
  }
  return next();
}

module.exports = { protect, managerOnly, customerOnly };
