// One error class for every "expected" failure (bad input, not found, ...).
// The error handler turns it into: { error: { code, message, details? } }
export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details; // optional: [{ field, message }]
  }
}

export const badRequest = (message, details) =>
  new HttpError(400, 'VALIDATION_ERROR', message, details);

export const notFound = (message = 'Not found') => new HttpError(404, 'NOT_FOUND', message);
