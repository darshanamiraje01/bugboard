const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email });

exports.register = async ({ name, email, password }) => {
  if (await User.findOne({ email })) throw new AppError('Email already registered', 409);
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash });
  return { user: publicUser(user), token: signToken(user) };
};

exports.login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same message for unknown email and wrong password, so attackers can't tell which was wrong
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError('Invalid email or password', 401);
  }
  return { user: publicUser(user), token: signToken(user) };
};