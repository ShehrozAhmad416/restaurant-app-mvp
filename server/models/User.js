const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES, EMAIL_REGEX } = require('../config/constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // one account per email
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Email is not valid'],
    },
    // select: false means the password is never returned by queries unless asked for.
    password: { type: String, required: [true, 'Password is required'], minlength: 8, select: false },
    role: { type: String, enum: { values: ROLES, message: 'Role must be customer or manager' }, default: 'customer' },
  },
  { timestamps: true },
);

// Hash the password with bcrypt before saving (used by register and by seed.js).
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = function matchPassword(plain) {
  return bcrypt.compare(plain, this.password);
};

// Never send the password, even hashed, in any JSON response.
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
