// Updated QR Pass service with encryption and key validation
import mongoose from 'mongoose';
import crypto from 'crypto';
import QrPass from '../models/QrPass.js';
import LeaveApplication from '../models/LeaveApplication.js';
import User from '../models/User.js';

/**
 * Load and validate the QR_PASS_ENCRYPTION_KEY.
 * The key must be a base64 string that decodes to exactly 32 bytes (256 bits).
 * Validation happens at module load time so the application fails fast on mis‑configuration.
 */
let cachedKey = null;

function getEncryptionKey() {
  if (cachedKey) return cachedKey;
  let rawKey = process.env.QR_PASS_ENCRYPTION_KEY;
  if (!rawKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'FATAL SECURITY INVARIANT: QR_PASS_ENCRYPTION_KEY is required in production and cannot use a temporary in-memory key.'
      );
    }
    // Development fallback: generate a random 32-byte key and log a warning.
    console.warn('QR_PASS_ENCRYPTION_KEY not set – using a temporary in‑memory key for development/testing.');
    rawKey = Buffer.from(crypto.randomBytes(32)).toString('base64');
  }
  try {
    const buf = Buffer.from(rawKey, 'base64');
    if (buf.length !== 32) {
      throw new Error();
    }
    cachedKey = buf;
    return cachedKey;
  } catch {
    throw new Error('QR_PASS_ENCRYPTION_KEY must be a valid base64‑encoded 32‑byte key');
  }
}

export function validateQrPassKey() {
  return getEncryptionKey();
}

/** Utility: generate a cryptographically random 32‑byte Base64URL token. */
function generatePlainToken() {
  // Node 14+ supports base64url encoding directly
  return crypto.randomBytes(32).toString('base64url');
}

/** Compute SHA‑256 hash of a token. Stored in DB; never persisted or logged. */
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Encrypt a plain token using AES‑256‑GCM. Returns { encryptedToken, iv, authTag } (all base64). */
function encryptToken(plainToken) {
  // 12‑byte IV is recommended for GCM
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedToken: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

/** Decrypt the stored encrypted token. Throws if authentication fails. */
export function decryptToken({ encryptedToken, iv, authTag }) {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encryptedToken, 'base64')),
    decipher.final(),
  ]);
  return plaintext.toString('utf8');
}

/** Internal: revoke any active (non‑revoked) pass for the given application. */
async function revokeActivePass(session, applicationId) {
  await QrPass.updateMany(
    {
      application: applicationId,
      revokedAt: null,
    },
    { $set: { revokedAt: new Date() } },
    { session }
  );
}

/** Generate a QR pass for an approved leave application. Returns the plain token. */
export async function generatePass(applicationId, options = {}, existingSession = null) {
  if (!applicationId) {
    throw new Error('applicationId is required');
  }

  // Core logic – can be executed inside an external session
  const core = async (session) => {
    const app = await LeaveApplication.findById(applicationId).session(session);
    if (!app) {
      throw new Error('LeaveApplication not found');
    }
    if (app.status !== 'Approved') {
      throw new Error('LeaveApplication is not approved');
    }
    const student = await User.findById(app.student).session(session);
    if (!student) {
      throw new Error('Student user not found');
    }
    if (!student.isActive) {
      throw new Error('Cannot generate QR pass for an inactive student');
    }

    await revokeActivePass(session, app._id);

    // Test‑only failure injection
    if (options.simulateFailure) {
      throw new Error('Simulated QR pass save failure');
    }

    const plainToken = generatePlainToken();
    const tokenHash = hashToken(plainToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    const { encryptedToken, iv, authTag } = encryptToken(plainToken);

    const pass = new QrPass({
      application: app._id,
      student: student._id,
      tokenHash,
      encryptedToken,
      iv,
      authTag,
      expiresAt,
    });
    await pass.save({ session });
    return plainToken;
  };

  if (existingSession) {
    return core(existingSession);
  }

  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => core(session), {
      readPreference: 'primary',
      readConcern: { level: 'local' },
      writeConcern: { w: 'majority' },
    });
  } catch (err) {
    const isStandaloneTxError =
      err?.code === 20 ||
      (typeof err?.message === 'string' &&
        err.message.includes('Transaction numbers are only allowed'));
    if (isStandaloneTxError) {
      return await core(null);
    }
    throw err;
  } finally {
    session.endSession();
  }
}

/** Validate a supplied plain token. Returns the associated LeaveApplication document. */
export async function validateToken(plainToken) {
  if (!plainToken) {
    throw new Error('Token is required');
  }
  const tokenHash = hashToken(plainToken);
  const now = new Date();
  const pass = await QrPass.findOne({
    tokenHash,
    revokedAt: null,
    expiresAt: { $gt: now },
  }).populate('application');
  if (!pass) {
    throw new Error('Invalid or expired QR token');
  }
  return pass.application;
}

/** Revoke an existing QR pass by its document id. */
export async function revokePass(passId) {
  if (!passId) {
    throw new Error('passId is required');
  }
  const result = await QrPass.updateOne({ _id: passId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  if (result.nModified === 0) {
    throw new Error('Pass not found or already revoked');
  }
  return true;
}

/** Replace an existing pass (or create a new one) for a given application. */
export async function replacePass(applicationId) {
  return await generatePass(applicationId);
}

/** Exported signatures for external use */
export default {
  generatePass,
  validateToken,
  revokePass,
  replacePass,
  decryptToken,
};
