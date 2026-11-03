/**
 * Centralized Global Error Handler Middleware
 * Formats errors into a standardized JSON response envelope.
 */
export const errorHandler = (err, req, res, _next) => {
  let statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : (err.statusCode || 500);

  const response = {
    status: 'error',
    message: err.message || 'Internal Server Error',
  };

  // Include stack trace only in development
  if (process.env.NODE_ENV !== 'production' && err.stack) {
    response.stack = err.stack;
  }

  // Handle specific known error types (e.g. Mongoose CastError, ValidationError, Duplicate Key)
  if (err.name === 'CastError') {
    statusCode = 400;
    response.message = `Invalid resource identifier: ${err.value}`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    response.message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  } else if (err.code === 11000 || (err.name === 'MongoServerError' && err.code === 11000)) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    response.message = `Duplicate resource: A record with that ${field} already exists.`;
  }

  res.status(statusCode).json(response);
};
