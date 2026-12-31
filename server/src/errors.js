export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function notFound(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', 'Resursa nu exista.'));
}

export function errorHandler(error, req, res, next) {
  const known = error instanceof ApiError;
  const badJson = error.type === 'entity.parse.failed';
  if (!known && !badJson) console.error(req.id, error);

  const status = known ? error.status : badJson ? 400 : 500;
  const code = known ? error.code : badJson ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR';
  const message = known ? error.message : badJson ? 'JSON invalid.' : 'A aparut o eroare. Incearca din nou.';
  res.status(status).json({ error: { code, message }, requestId: req.id });
}
