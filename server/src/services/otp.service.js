import crypto from 'crypto';
import OtpChallenge from '../models/OtpChallenge.js';
import User from '../models/User.js';
import LeaveApplication from '../models/LeaveApplication.js';

/**
 * Helper: load and validate the master encryption key.
 * Returns a Buffer of exactly 32 bytes.
 * Throws if missing or invalid.
 */
function getMasterKey() {
  const encoded = process.env.OTP_DELIVERY_KEY;
  if (!encoded) {
    throw new Error('OTP_DELIVERY_KEY is not configured');
  }
  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32) {
    throw new Error('OTP_DELIVERY_KEY must be a Base64-encoded 32-byte key');
  }
  return key;
}

export function validateOtpKey() {
  return getMasterKey();
}

/**
 * Encrypt a plaintext payload (string) using AES‑256‑GCM.
 * Returns a base64 string containing iv || authTag || ciphertext.
 */
function encryptPayload(plaintext, masterKey) {
  const iv = crypto.randomBytes(12); // 96‑bit nonce recommended for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', masterKey, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]).toString('base64');
}

/**
 * Decrypt a payload produced by encryptPayload.
 */
function decryptPayload(encBase64, masterKey) {
  const data = Buffer.from(encBase64, 'base64');
  const iv = data.slice(0, 12);
  const authTag = data.slice(12, 28);
  const ciphertext = data.slice(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', masterKey, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  return plaintext;
}

/**
 * Derive a PBKDF2 hash of the OTP.
 * Returns hex string.
 */
function hashOtp(otp, salt) {
  return crypto.pbkdf2Sync(otp, salt, 100000, 32, 'sha256').toString('hex');
}

/**
 * Create a new OTP challenge.
 * Returns { challengeId, expiresAt }.
 */
export async function createChallenge(parentId, applicationId) {
  // Validate master key early
  const masterKey = getMasterKey();

  // Load parent and verify role
  const parent = await User.findById(parentId);
  if (!parent) throw new Error('Parent not found');
  if (parent.role !== 'parent') throw new Error('User is not a parent');

  // Load leave application
  const application = await LeaveApplication.findById(applicationId);
  if (!application) throw new Error('Leave application not found');

  // Verify the application belongs to a student linked to the parent
  const studentId = application.student;
  const isLinked = parent.parentStudentIds && parent.parentStudentIds.some((id) => id.equals(studentId));
  if (!isLinked) throw new Error('Parent is not linked to the student for this application');

  // Remove any existing active challenge (used:false, not expired) for this parent/application pair
  await OtpChallenge.deleteMany({ parentId, applicationId, used: false, expiresAt: { $gt: new Date() } });

  // Generate OTP
  const otpNum = crypto.randomInt(0, 1_000_000);
  const otp = otpNum.toString().padStart(6, '0');

  // Generate salt (16‑byte) and hash
  const salt = crypto.randomBytes(16).toString('hex');
  const otpHash = hashOtp(otp, salt);

  // Encrypt delivery payload (the OTP itself)
  const encryptedDelivery = encryptPayload(otp, masterKey);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes
  const resendAllowedAt = new Date(now.getTime() + 60 * 1000); // 60 seconds

  const challenge = await OtpChallenge.create({
    parentId,
    studentId,
    applicationId,
    otpHash,
    salt,
    encryptedDelivery,
    expiresAt,
    resendAllowedAt,
  });

  return { challengeId: challenge._id.toString(), expiresAt: challenge.expiresAt };
}

/**
 * Retrieve the plaintext OTP for an active challenge.
 */
export async function getPlainOtp(parentId, applicationId) {
  const masterKey = getMasterKey();
  const now = new Date();
  const challenge = await OtpChallenge.findOne({
    parentId,
    applicationId,
    used: false,
    expiresAt: { $gt: now },
  });
  if (!challenge) throw new Error('Active OTP challenge not found');

  // Decrypt payload, return OTP string
  return decryptPayload(challenge.encryptedDelivery, masterKey);
}

/**
 * Verify a supplied OTP.
 * Returns { success: boolean, attemptsRemaining?: number, message?: string }
 */
export async function verifyOtp(parentId, applicationId, suppliedOtp) {
  if (!/^[0-9]{6}$/.test(suppliedOtp)) {
    throw new Error('OTP must be exactly six numeric digits');
  }

  const now = new Date();
  const maxAttempts = 5;

  // Find the active challenge
  const challenge = await OtpChallenge.findOne({
    parentId,
    applicationId,
    used: false,
    expiresAt: { $gt: now },
  });

  if (!challenge) {
    throw new Error('Active OTP challenge not found');
  }

  if (challenge.attempts >= maxAttempts) {
    // Invalidate challenge
    await OtpChallenge.updateOne({ _id: challenge._id }, { $set: { used: true } });
    throw new Error('Maximum verification attempts exceeded');
  }

  const suppliedHash = hashOtp(suppliedOtp, challenge.salt);
  const hashBuffer = Buffer.from(challenge.otpHash, 'hex');
  const suppliedBuffer = Buffer.from(suppliedHash, 'hex');
  const hashesMatch = crypto.timingSafeEqual(hashBuffer, suppliedBuffer);

  if (hashesMatch) {
    // Successful verification – atomically mark used and increment attempts
    const updated = await OtpChallenge.findOneAndUpdate(
      { _id: challenge._id, used: false },
      { $set: { used: true }, $inc: { attempts: 1 } },
      { new: true }
    );
    if (!updated) {
      // Should not happen, but treat as failure
      return { success: false, attemptsRemaining: maxAttempts - challenge.attempts, message: 'OTP verification race condition' };
    }
    return { success: true, message: 'OTP verified' };
  } else {
    // Increment attempts atomically
    const updated = await OtpChallenge.findOneAndUpdate(
      { _id: challenge._id, used: false, attempts: { $lt: maxAttempts } },
      { $inc: { attempts: 1 } },
      { new: true }
    );
    const attemptsRemaining = maxAttempts - (updated?.attempts ?? maxAttempts);
    if (attemptsRemaining <= 0) {
      await OtpChallenge.updateOne({ _id: challenge._id }, { $set: { used: true } });
    }
    return { success: false, attemptsRemaining, message: 'Incorrect OTP' };
  }
}


/**
 * Resend OTP – generate a fresh challenge respecting cooldown.
 */
export async function resendOtp(parentId, applicationId) {
  const now = new Date();
  // Find the most recent challenge (including used)
  const latest = await OtpChallenge.findOne({ parentId, applicationId }).sort({ createdAt: -1 });
  if (latest && latest.resendAllowedAt > now) {
    const waitSec = Math.ceil((latest.resendAllowedAt - now) / 1000);
    throw new Error(`Resend cooldown active. Try again in ${waitSec} seconds`);
  }

  // Invalidate any active challenge
  await OtpChallenge.updateMany({ parentId, applicationId, used: false }, { $set: { used: true } });

  // Create fresh challenge (reuses createChallenge logic)
  return await createChallenge(parentId, applicationId);
}
