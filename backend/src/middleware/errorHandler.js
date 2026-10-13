// Middleware penanganan error
import { HttpError } from '../utils/httpError.js';

/**
 * Tangani error MySQL spesifik
 * @param {Error} error
 * @returns {HttpError}
 */
function mapMySQLError(error) {
  const code = error.code;
  const errno = error.errno;

  // Error duplikat (entry sama)
  if (errno === 1062 || code === 'ER_DUP_ENTRY') {
    return HttpError.conflict('Data sudah ada (duplikat)');
  }

  // Foreign key tidak ada
  if (errno === 1452 || code === 'ER_NO_REFERENCED_ROW_2') {
    return HttpError.unprocessable('Data referensi tidak ditemukan');
  }

  // Data masih dipakai (foreign key constraint)
  if (errno === 1451 || code === 'ER_ROW_IS_REFERENCED_2') {
    return HttpError.conflict('Data masih digunakan di tempat lain');
  }

  // Value tidak valid untuk ENUM
  if (code === 'ER_WRONG_VALUE_FOR_TYPE' || errno === 1265) {
    return HttpError.badRequest('Nilai tidak valid untuk kolom');
  }

  // Constraint violation
  if (code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return HttpError.badRequest('Melanggar batasan data');
  }

  // Data terlalu panjang
  if (errno === 1406 || code === 'ER_DATA_TOO_LONG') {
    return HttpError.badRequest('Data terlalu panjang');
  }

  return null;
}

/**
 * Global error handler middleware
 */
export function errorHandler(err, req, res, next) {
  // Log error untuk debugging (tanpa stack trace di production)
  if (process.env.NODE_ENV !== 'production') {
    console.error('Error:', err);
  }

  // Jika sudah HttpError, kirim langsung
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({
      message: err.message,
      ...(err.details && { details: err.details }),
    });
  }

  // Map error MySQL
  const mappedError = mapMySQLError(err);
  if (mappedError) {
    return res.status(mappedError.statusCode).json({
      message: mappedError.message,
      ...(mappedError.details && { details: mappedError.details }),
    });
  }

  // Error validasi Zod
  if (err.name === 'ZodError') {
    const details = err.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    return res.status(400).json({
      message: 'Validasi gagal',
      details,
    });
  }

  // Error JWT
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ message: 'Token tidak valid' });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Token sudah kadaluarsa' });
  }

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'File terlalu besar' });
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ message: 'Field file tidak diharapkan' });
  }

  // Default: 500 Internal Server Error
  return res.status(500).json({
    message: 'Internal server error',
  });
}

// Middleware untuk 404
export function notFoundHandler(req, res) {
  return res.status(404).json({
    message: `Route ${req.method} ${req.path} tidak ditemukan`,
  });
}

export default { errorHandler, notFoundHandler };
