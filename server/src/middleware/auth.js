import { verifyToken } from '../config/jwt.js';
import User from '../models/User.js';

/**
 * Middleware: Verifies Bearer JWT token and loads corresponding active user from MongoDB.
 * Never trusts user IDs, roles, or relationships from client request bodies/headers.
 */
export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication required. Authorization header missing.',
      });
    }

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return res.status(401).json({
        status: 'error',
        message: 'Malformed authorization token format. Expected Bearer <token>.',
      });
    }

    const token = parts[1];
    let decoded;

    try {
      decoded = verifyToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          status: 'error',
          message: 'Authentication token has expired. Please log in again.',
        });
      }
      return res.status(401).json({
        status: 'error',
        message: 'Invalid authentication token.',
      });
    }

    if (!decoded || !decoded.sub) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid authentication token payload.',
      });
    }

    // Always fetch active user state freshly from MongoDB
    const user = await User.findById(decoded.sub);

    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'User account not found or has been deactivated.',
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        status: 'error',
        message: 'User account is inactive. Please contact administration.',
      });
    }

    // Attach active database-verified user to the request object
    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware factory: Role-based authorization using database-derived user role.
 * Prohibits access with 403 Forbidden if user's role is not within allowedRoles.
 */
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication required before checking permissions.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: `Forbidden: Access denied for role '${req.user.role}'. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    next();
  };
};

