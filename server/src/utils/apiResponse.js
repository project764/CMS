class AppError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function ok(res, data = {}, message = '', meta = undefined, status = 200) {
  const payload = { success: true, data, message };
  if (meta !== undefined) payload.meta = meta;
  return res.status(status).json(payload);
}

function fail(res, status = 500, code = 'INTERNAL_ERROR', message = 'Something went wrong') {
  return res.status(status).json({
    success: false,
    error: { code, message },
  });
}

module.exports = { AppError, ok, fail };
