import mongoose from 'mongoose';

/**
 * OtpChallenge schema – stores a one‑time‑password verification challenge for a parent.
 * The schema follows the repository's conventions (timestamps, toJSON/toObject transforms,
 * required validation, and index definitions). Plaintext OTP is never persisted.
 */
const otpChallengeSchema = new mongoose.Schema(
  {
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Parent reference is required'],
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LeaveApplication',
      required: [true, 'Leave application reference is required'],
    },
    otpHash: {
      type: String,
      required: [true, 'OTP hash is required'],
    },
    salt: {
      type: String,
      required: [true, 'Salt is required'],
    },
    encryptedDelivery: {
      type: String,
      required: [true, 'Encrypted delivery payload is required'],
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiry date is required'],
    },
    attempts: {
      type: Number,
      default: 0,
      min: [0, 'Attempts cannot be negative'],
    },
    used: {
      type: Boolean,
      default: false,
    },
    resendAllowedAt: {
      type: Date,
      required: [true, 'Resend allowed timestamp is required'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

// TTL index – document expires automatically when `expiresAt` is reached.
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Partial unique index to guarantee a single *active* (used:false) challenge per parent+application.
// Historical (used:true) challenges are kept for audit purposes.
otpChallengeSchema.index(
  { parentId: 1, applicationId: 1, used: 1 },
  { unique: true, partialFilterExpression: { used: false } }
);
// Non‑unique index for fast lookup of any challenge (including used) – useful for history queries.
otpChallengeSchema.index({ parentId: 1, applicationId: 1 });

const OtpChallenge = mongoose.model('OtpChallenge', otpChallengeSchema);
export default OtpChallenge;

