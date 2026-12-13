const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { User, Student, Teacher, Parent } = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} = require('../utils/jwt');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;

function setRefreshCookie(res, token) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

async function loadRoleProfile(user) {
  if (user.role === 'student') {
    return Student.findOne({ user: user._id }).populate('class department');
  }
  if (user.role === 'teacher') {
    return Teacher.findOne({ user: user._id }).populate('department subjects');
  }
  if (user.role === 'parent') {
    return Parent.findOne({ user: user._id }).populate({
      path: 'children',
      populate: [{ path: 'user', select: 'name email avatarUrl' }, { path: 'class' }, { path: 'department' }],
    });
  }
  return null;
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return next(new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));
    }
    if (!user.isActive) {
      return next(new AppError(403, 'ACCOUNT_INACTIVE', 'Account has been deactivated'));
    }
    if (user.lockUntil && user.lockUntil > new Date()) {
      return next(
        new AppError(
          423,
          'ACCOUNT_LOCKED',
          'Account locked due to 5 failed login attempts. Try again in 15 minutes.'
        )
      );
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        await user.save();
        return next(
          new AppError(
            423,
            'ACCOUNT_LOCKED',
            'Account locked due to 5 failed login attempts. Try again in 15 minutes.'
          )
        );
      }
      await user.save();
      return next(new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    setRefreshCookie(res, refreshToken);
    const profile = await loadRoleProfile(user);
    return ok(res, { accessToken, user: user.toSafeJSON(), profile }, 'Logged in successfully');
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Refresh token missing'));
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired refresh token'));
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive || user.refreshTokenHash !== hashToken(token)) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Refresh token invalidated'));
    }

    const accessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    user.refreshTokenHash = hashToken(newRefreshToken);
    await user.save();

    setRefreshCookie(res, newRefreshToken);
    return ok(res, { accessToken }, 'Token refreshed');
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.user) {
      req.user.refreshTokenHash = null;
      await req.user.save();
    }
    res.clearCookie('refreshToken', { path: '/' });
    return ok(res, {}, 'Logged out successfully');
  } catch (err) {
    return next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    let devResetToken;
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      user.resetPasswordTokenHash = hashToken(rawToken);
      user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TTL_MS);
      await user.save();
      if (env.nodeEnv !== 'production') {
        devResetToken = rawToken;
      }
    }
    return ok(
      res,
      env.nodeEnv !== 'production' ? { devResetToken } : {},
      'If an account exists for that email, a reset link has been sent'
    );
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    const user = await User.findOne({
      resetPasswordTokenHash: hashToken(token),
      resetPasswordExpiresAt: { $gt: new Date() },
    });
    if (!user) {
      return next(new AppError(400, 'INVALID_TOKEN', 'Reset token is invalid or expired'));
    }

    user.passwordHash = await bcrypt.hash(newPassword, env.bcryptRounds);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.mustChangePassword = false;
    user.refreshTokenHash = null;
    await user.save();

    return ok(res, {}, 'Password reset successfully');
  } catch (err) {
    return next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const match = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!match) {
      return next(new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect'));
    }

    req.user.passwordHash = await bcrypt.hash(newPassword, env.bcryptRounds);
    req.user.mustChangePassword = false;
    await req.user.save();

    return ok(res, req.user.toSafeJSON(), 'Password updated');
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const profile = await loadRoleProfile(req.user);
    return ok(res, { user: req.user.toSafeJSON(), profile });
  } catch (err) {
    return next(err);
  }
}

async function updatePreferences(req, res, next) {
  try {
    const { themePreference, emailNotifications, phone } = req.body;
    if (themePreference !== undefined) req.user.themePreference = themePreference;
    if (emailNotifications !== undefined) req.user.emailNotifications = emailNotifications;
    if (phone !== undefined) req.user.phone = phone;
    await req.user.save();
    return ok(res, req.user.toSafeJSON(), 'Preferences updated');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  me,
  updatePreferences,
};
