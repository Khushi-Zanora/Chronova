import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, null, 'NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;
  let code = err.code || 'INTERNAL_ERROR';

  if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier for field "${err.path}"`;
    code = 'INVALID_ID';
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `A record with that ${duplicateField} already exists`;
    code = 'DUPLICATE_KEY';
  } else if (err.name === 'VersionError') {
    statusCode = 409;
    message = 'Resource was modified concurrently. Please try again.';
    code = 'CONFLICT';
  }

  if (statusCode >= 500 && !err.isOperational && process.env.NODE_ENV !== 'test') {
    console.error(`[API 500] ${err.name || 'Error'}: ${err.message}`);
    if (err.stack) console.error(err.stack);
  }

  const response = {
    success: false,
    message,
    code,
  };

  if (details) {
    response.details = details;
  }

  if (!env.isProduction && statusCode >= 500) {
    response.stack = err.stack;
  }

  return res.status(statusCode).json(response);
}
