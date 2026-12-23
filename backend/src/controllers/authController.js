const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { AppError } = require('../utils/errors');

function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password, phone, dateOfBirth, gender, bloodGroup, address } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return next(new AppError('An account with this email already exists', 409));
    }

    const user = await User.create({
      name,
      email,
      password,
      role: 'patient',
      phone,
      dateOfBirth,
      gender,
      bloodGroup,
      address,
    });

    const token = signToken(user);
    res.status(201).json({
      success: true,
      token,
      user,
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return next(new AppError('Invalid email or password', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Account has been deactivated', 403));
    }

    let doctorProfile = null;
    if (user.role === 'doctor') {
      doctorProfile = await Doctor.findOne({ user: user._id }).populate('department');
    }

    const token = signToken(user);
    res.json({
      success: true,
      token,
      user: user.toJSON(),
      doctorProfile,
    });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res, next) {
  try {
    let doctorProfile = null;
    if (req.user.role === 'doctor') {
      doctorProfile = await Doctor.findOne({ user: req.user._id }).populate('department');
    }
    res.json({
      success: true,
      user: req.user,
      doctorProfile,
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const allowed = ['name', 'phone', 'dateOfBirth', 'gender', 'bloodGroup', 'address'];
    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        req.user[field] = req.body[field];
      }
    }
    await req.user.save();
    res.json({ success: true, user: req.user });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
};

