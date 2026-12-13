const { AppError, fail } = require('../utils/apiResponse');
const logger = require('../config/logger');

function notFoundHandler(req, res) {
  return fail(res, 404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return fail(res, err.status, err.code, err.message);
  }
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message).join('; ');
    return fail(res, 400, 'VALIDATION_ERROR', messages || err.message);
  }
  if (err && err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {}).join(', ');
    return fail(res, 409, 'DUPLICATE_KEY', `Duplicate value for ${fields || 'unique field'}`);
  }
  if (err && err.name === 'CastError') {
    return fail(res, 400, 'INVALID_ID', `Invalid ${err.path || 'identifier'}`);
  }
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return fail(res, 400, 'FILE_TOO_LARGE', 'Uploaded file exceeds the 10 MB limit');
  }
  logger.error({ err, requestId: req.requestId }, 'Unhandled error');
  return fail(res, 500, 'INTERNAL_ERROR', err?.message || 'Internal server error');
}

module.exports = { notFoundHandler, errorHandler };
