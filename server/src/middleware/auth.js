const { User } = require('../models');
const { verifyAccessToken } = require('../utils/jwt');
const { AppError } = require('../utils/apiResponse');

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (!token) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token required'));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired access token'));
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Account not found or inactive'));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireAuth };
