// Async handler wrapper - menangkap error dan lempar ke next()
/**
 * Wrapper untuk route handler async
 * @param {Function} fn - Async function handler
 * @returns {Function} Express middleware
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export default asyncHandler;
