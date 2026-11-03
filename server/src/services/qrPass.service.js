import mongoose from 'mongoose';
import crypto from 'crypto';
import QrPass from '../models/QrPass.js';
import LeaveApplication from '../models/LeaveApplication.js';
import User from '../models/User.js';

/**
 * Utility: generate a cryptographically random 32‑byte Base64URL token.
 */
function generatePlainToken() {
  // Node 14+ supports base64url encoding directly
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Compute SHA‑256 hash of a token. Stored in DB; never persisted or logged.
 */
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Internal: revoke any active (non‑revoked) pass for the given application.
 * This is used to guarantee the partial unique index on `application`.
 */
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

/**
 * Generate a QR pass for an approved leave application.
 * Returns the **plain token** (the caller must transmit it to the client).
 * Throws on validation errors.
 */
export async function generatePass(applicationId, options = {}) {
  if (!applicationId) {
    throw new Error('applicationId is required');
  }

  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      // Load and verify application inside transaction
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

      // Revoke any existing active pass atomically
      await revokeActivePass(session, app._id);

      // Test‑only failure injection (options based)
      if (options.simulateFailure) {
        throw new Error('Simulated QR pass save failure');
      }

      const plainToken = generatePlainToken();
      const tokenHash = hashToken(plainToken);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      const pass = new QrPass({
        application: app._id,
        student: student._id,
        tokenHash,
        expiresAt,
      });
      await pass.save({ session });
      return plainToken;
    }, { readPreference: 'primary', readConcern: { level: 'local' }, writeConcern: { w: 'majority' } });
  } finally {
    session.endSession();
  }
}
  if (!applicationId) {
    throw new Error('applicationId is required');
  }

  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      // Load and verify application inside transaction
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

      // Revoke any existing active pass atomically
      await revokeActivePass(session, app._id);

      // *** Test‑only failure injection ***
      if (process.env.SIMULATE_QR_PASS_SAVE_FAILURE === 'true') {
        // Throw after revocation but before creating the new pass to trigger a transaction abort.
        throw new Error('Simulated QR pass save failure');
      }

      const plainToken = generatePlainToken();
      const tokenHash = hashToken(plainToken);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      const pass = new QrPass({
        application: app._id,
        student: student._id,
        tokenHash,
        expiresAt,
      });
      await pass.save({ session });
      return plainToken;
    }, { readPreference: 'primary', readConcern: { level: 'local' }, writeConcern: { w: 'majority' } });
  } finally {
    session.endSession();
  }
}

/**
 * Validate a supplied plain token. Returns the associated LeaveApplication document.
 * Throws if token is invalid, expired, or revoked.
 */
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
  // Return the populated LeaveApplication for further use by caller
  return pass.application;
}

/**
 * Revoke an existing QR pass by its document id.
 */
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

/**
 * Replace an existing pass (or create a new one) for a given application.
 * Revokes any active pass and generates a fresh token.
 */
export async function replacePass(applicationId) {
  // Reuse generatePass which already revokes any active pass within a transaction
  return await generatePass(applicationId);
}

/** Exported signatures for external use */
export default {
  generatePass,
  validateToken,
  revokePass,
  replacePass,
};
