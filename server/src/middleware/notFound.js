/**
 * 404 Not Found Middleware
 * Intercepts requests that do not match any defined application routes.
 */
export const notFound = (req, res) => {
  res.status(404).json({
    status: 'error',
    message: `Resource not found: ${req.method} ${req.originalUrl}`,
  });
};
