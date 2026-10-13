// Custom HTTP Error class
export class HttpError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'HttpError';
  }

  // Factory methods untuk error umum
  static badRequest(message, details = null) {
    return new HttpError(400, message, details);
  }

  static unauthorized(message = 'Unauthorized') {
    return new HttpError(401, message);
  }

  static forbidden(message = 'Forbidden') {
    return new HttpError(403, message);
  }

  static notFound(resource = 'Resource') {
    return new HttpError(404, `${resource} tidak ditemukan`);
  }

  static conflict(message) {
    return new HttpError(409, message);
  }

  static unprocessable(message, details = null) {
    return new HttpError(422, message, details);
  }

  static internal(message = 'Internal server error') {
    return new HttpError(500, message);
  }
}

export default HttpError;
