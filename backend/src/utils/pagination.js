// Helper untuk response pagination
/**
 * Buat meta object untuk response ber分页
 * @param {number} page - Halaman saat ini
 * @param {number} limit - Item per halaman
 * @param {number} total - Total item
 * @returns {Object} Meta object
 */
export function paginationMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    total_pages: Math.ceil(total / limit),
  };
}

/**
 * Parse query string untuk pagination
 * @param {Object} query - Express query object
 * @param {number} defaultLimit - Default limit
 * @param {number} maxLimit - Maximum limit
 * @returns {Object} { page, limit, offset }
 */
export function parsePagination(query, defaultLimit = 10, maxLimit = 100) {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit) || defaultLimit));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/**
 * Response sukses dengan data
 * @param {Object} res - Express response
 * @param {any} data - Data response
 * @param {Object} meta - Meta pagination (optional)
 */
export function sendSuccess(res, data, meta = null) {
  const response = { data };
  if (meta) {
    response.meta = meta;
  }
  return res.json(response);
}

/**
 * Response sukses dengan status code spesifik
 * @param {Object} res - Express response
 * @param {any} data - Data response
 * @param {number} statusCode - HTTP status code
 */
export function sendCreated(res, data, statusCode = 201) {
  return res.status(statusCode).json({ data });
}

export default { paginationMeta, parsePagination, sendSuccess, sendCreated };
