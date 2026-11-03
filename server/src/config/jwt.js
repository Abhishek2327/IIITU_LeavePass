import jwt from 'jsonwebtoken';

const MIN_SECRET_LENGTH = 32;
const DISALLOWED_PRODUCTION_SECRETS = [
  'your-super-secret-jwt-signing-key-min-32-chars-long',
  'your-super-secret-jwt-key-min-32-chars-long',
  '12345678901234567890123456789012',
  'change_this_secret_in_production_environment',
  'default_jwt_secret_key_placeholder_123',
];

/**
 * Validates and retrieves the JWT secret key.
 * In production, strictly enforces presence, length, and non-predictability.
 */
export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!secret || secret.trim() === '') {
    if (isProduction) {
      throw new Error(
        'FATAL SECURITY INVARIANT: JWT_SECRET environment variable is missing in production. Server startup aborted.'
      );
    }
    // Strict requirement: Do not use a predictable fallback secret even in non-prod unless explicitly defined
    throw new Error('JWT_SECRET environment variable is not defined in server/.env');
  }

  if (isProduction) {
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `FATAL SECURITY INVARIANT: Production JWT_SECRET is too short (${secret.length} chars). Minimum length is ${MIN_SECRET_LENGTH} characters.`
      );
    }
    if (DISALLOWED_PRODUCTION_SECRETS.includes(secret.trim())) {
      throw new Error(
        'FATAL SECURITY INVARIANT: Production JWT_SECRET is set to an insecure default placeholder. Please supply a cryptographically strong secret.'
      );
    }
  }

  return secret.trim();
};

/**
 * Returns configured JWT expiration duration. Defaults to '1d'.
 */
export const getJwtExpiresIn = () => {
  return process.env.JWT_EXPIRES_IN || '1d';
};

/**
 * Signs a new JWT for an authenticated user.
 * Payload includes standard 'sub' (user database ID) and 'role'.
 * The database remains the source of truth for authorization checks.
 */
export const signToken = (user) => {
  const secret = getJwtSecret();
  const expiresIn = getJwtExpiresIn();

  const payload = {
    sub: user._id ? user._id.toString() : user.id,
    role: user.role,
  };

  return jwt.sign(payload, secret, { expiresIn });
};

/**
 * Cryptographically verifies a JWT string and returns its decoded payload.
 * Throws JsonWebTokenError or TokenExpiredError if invalid or expired.
 */
export const verifyToken = (token) => {
  const secret = getJwtSecret();
  return jwt.verify(token, secret);
};

