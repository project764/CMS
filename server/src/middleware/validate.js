const { AppError } = require('../utils/apiResponse');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const msg = result.error.issues.map((i) => `${i.path.join('.') || source}: ${i.message}`).join('; ');
      return next(new AppError(400, 'VALIDATION_ERROR', msg));
    }
    req[source] = result.data;
    return next();
  };
}

module.exports = { validate };
