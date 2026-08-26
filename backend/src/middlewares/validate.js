const { sendError } = require('../utils/apiResponse');

/**
 * validate(schema) — Zod schema validation middleware.
 * Pass a Zod object schema; validates req.body and strips unknown fields.
 */
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const messages = result.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`);
    return sendError(res, 400, messages.join('; '));
  }
  req.body = result.data; // Replace with parsed (strip-unknown) data
  next();
};

module.exports = validate;
