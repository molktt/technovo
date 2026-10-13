// Middleware validasi Zod
import { HttpError } from '../utils/httpError.js';

/**
 * Buat middleware validasi dari schema Zod
 * @param {Object} schema - Schema Zod (body/query/params)
 * @param {string} source - 'body', 'query', atau 'params'
 * @returns {Function} Express middleware
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const data = req[source];
    const result = schema.safeParse(data);

    if (!result.success) {
      const details = result.error.errors.map(err => ({
        field: err.path.join('.'),
        message: err.message,
      }));
      return next(HttpError.badRequest('Validasi gagal', details));
    }

    // Simpan hasil yang sudah di-parse
    req.valid = result.data;
    return next();
  };
}

/**
 * Validasi request body
 */
export function validateBody(schema) {
  return validate(schema, 'body');
}

/**
 * Validasi query parameters
 */
export function validateQuery(schema) {
  return validate(schema, 'query');
}

/**
 * Validasi route parameters
 */
export function validateParams(schema) {
  return validate(schema, 'params');
}

export default { validate, validateBody, validateQuery, validateParams };
