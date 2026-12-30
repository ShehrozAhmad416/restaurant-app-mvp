const jwt = require('jsonwebtoken');
const User = require('../models/User');
const handleError = require('../utils/handleError');
const { EMAIL_REGEX, PASSWORD_REGEX, ROLES } = require('../config/constants');

const signToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d', // token expires in one day
  });

// Only these fields are ever sent to the app (never the password).
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });

// POST /api/auth/register  (public)
async function register(req, res) {
  try {
    const { name, email, password, role = 'customer' } = req.body || {};
    if (!name || !String(name).trim()) return res.status(400).json({ message: 'Name is required' });
    if (!email || !EMAIL_REGEX.test(String(email).trim())) return res.status(400).json({ message: 'A valid email is required' });
    if (!password || !PASSWORD_REGEX.test(password)) {
      return res.status(400).json({ message: 'Password needs at least 8 characters, including a digit' });
    }
    if (!ROLES.includes(role)) return res.status(400).json({ message: 'Role must be customer or manager' });

    const exists = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (exists) return res.status(409).json({ message: 'An account with this email already exists' });

    // The password is hashed with bcrypt by the pre('save') hook in models/User.js.
    const user = await User.create({ name: String(name).trim(), email, password, role });
    return res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    return handleError(res, error);
  }
}

// POST /api/auth/login  (public)
async function login(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+password');
    // Same message for "no such user" and "wrong password", so attackers can't probe emails.
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    return res.status(200).json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    return handleError(res, error);
  }
}

// GET /api/auth/me  (protected) — lets the app check that a saved token is still valid.
async function me(req, res) {
  try {
    return res.status(200).json({ user: publicUser(req.user) });
  } catch (error) {
    return handleError(res, error);
  }
}

module.exports = { register, login, me };
