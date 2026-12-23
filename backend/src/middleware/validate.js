const { ZodError } = require('zod');
const { AppError } = require('../utils/errors');

function validate(schema, source = 'body') {
  return (req, _res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const message = err.errors.map((e) => `${e.path.join('.') || 'input'}: ${e.message}`).join('; ');
        return next(new AppError(message, 400, err.errors));
      }
      next(err);
    }
  };
}

module.exports = { validate };

