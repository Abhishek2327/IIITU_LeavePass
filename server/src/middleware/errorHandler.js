/**
 * Centralized Global Error Handler Middleware
 * Formats errors into a standardized JSON response envelope.
 */
export const errorHandler = (err, req, res, _next) => {
  const statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : (err.statusCode || 500);

  const response = {
    status: 'error',
    message: err.message || 'Internal Server Error',
  };

  // Include stack trace only in development
  if (process.env.NODE_ENV !== 'production' && err.stack) {
    response.stack = err.stack;
  }

  // Handle specific known error types (e.g. Mongoose CastError or ValidationError)
  if (err.name === 'CastError') {
    response.message = `Invalid resource identifier: ${err.value}`;
  } else if (err.name === 'ValidationError') {
    response.message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  }

  res.status(statusCode).json(response);
};
