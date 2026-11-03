import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken } from '../config/jwt.js';

// Pre-computed dummy bcrypt hash to equalize execution time on failed lookups (mitigates timing attacks)
const DUMMY_HASH = '$2a$10$e8OhG.rC2P0Bv/8t0h94h.sD7sFh0LkJ.y4Yn4E7Ewhz4vYx6hGhe';

/**
 * POST /api/auth/login
 * Validates credentials, verifies password hash, and issues a signed JWT.
 * Generic 401 response prevents user enumeration.
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    // Validate presence and type of credentials
    if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
      return res.status(400).json({
        status: 'error',
        message: 'Email and password are required and must be strings.',
      });
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password.trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Email and password cannot be empty.',
      });
    }

    // Input length protection
    if (trimmedEmail.length > 254 || password.length > 128) {
      return res.status(400).json({
        status: 'error',
        message: 'Supplied credentials exceed permitted input length.',
      });
    }

    // Find user by normalized email, explicitly including passwordHash for verification
    const user = await User.findOne({ email: trimmedEmail }).select('+passwordHash');

    if (!user) {
      // Execute dummy comparison to mitigate timing attacks
      await bcrypt.compare(password, DUMMY_HASH);
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password.',
      });
    }

    // Compare provided password with stored passwordHash
    const isMatch = await user.comparePassword(password);

    // Reject incorrect password or inactive account with identical generic response to prevent enumeration
    if (!isMatch || !user.isActive) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password.',
      });
    }

    // Issue signed JWT
    const token = signToken(user);

    // Build safe user payload strictly without passwordHash
    const safeUser = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };

    if (user.rollNumber) {
      safeUser.rollNumber = user.rollNumber;
      safeUser.studentId = user.rollNumber;
    }
    if (user.department) safeUser.department = user.department;
    if (user.semester) safeUser.semester = user.semester;
    if (user.hostel) safeUser.hostel = user.hostel;
    if (user.roomNo) {
      safeUser.roomNo = user.roomNo;
      safeUser.room = user.roomNo;
    }
    if (user.phone) {
      safeUser.phone = user.phone;
      safeUser.mobile = user.phone;
    }
    if (user.relationship) safeUser.relationship = user.relationship;
    if (user.parentStudentIds && user.parentStudentIds.length > 0) {
      safeUser.parentStudentIds = user.parentStudentIds;
    }

    return res.status(200).json({
      success: true,
      data: {
        token,
        user: safeUser,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Requires a valid Bearer token. Returns the active user's safe profile representation.
 */
export const getMe = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      data: {
        user: req.user.toSafeObject(),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/logout
 * Stateless JWT logout endpoint.
 * Documented limitation: client discards token; unexpired tokens remain cryptographically
 * valid until expiry unless server-side token revocation is implemented.
 */
export const logout = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      message:
        'Logged out successfully. Note: As authentication is stateless via JWT, the client must discard the token. Unexpired tokens remain cryptographically valid until expiration unless a server-side revocation list is implemented in a future phase.',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/register
 * Prohibits public self-registration for privileged roles (admin, warden, head_warden, security).
 */
export const register = async (req, res, _next) => {
  const { role } = req.body || {};
  const privilegedRoles = ['admin', 'warden', 'head_warden', 'security'];

  if (privilegedRoles.includes(role)) {
    return res.status(403).json({
      status: 'error',
      message: `Prohibited: Public registration for privileged role '${role}' is not allowed. Accounts must be provisioned by administrators.`,
    });
  }

  return res.status(403).json({
    status: 'error',
    message: 'Public self-registration is currently disabled. All accounts must be provisioned via administrative channels.',
  });
};

