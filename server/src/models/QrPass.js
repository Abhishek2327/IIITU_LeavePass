import mongoose from 'mongoose';

const qrPassSchema = new mongoose.Schema(
  {
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LeaveApplication',
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
    },
    // Encrypted representation of the plain token (AES‑256‑GCM)
    encryptedToken: {
      type: String, // base64 ciphertext
      required: true,
    },
    iv: {
      type: String, // base64 IV (12 bytes typical for GCM)
      required: true,
    },
    authTag: {
      type: String, // base64 authentication tag (16 bytes)
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        // Hide all secret fields from JSON responses
        delete ret.tokenHash;
        delete ret.encryptedToken;
        delete ret.iv;
        delete ret.authTag;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.tokenHash;
        delete ret.encryptedToken;
        delete ret.iv;
        delete ret.authTag;
        return ret;
      },
    },
  }
);

// Unique hash for the token value
qrPassSchema.index({ tokenHash: 1 }, { unique: true });

// At most one *active* pass per application (revokedAt == null). Expired passes are removed by the TTL index.
qrPassSchema.index(
  { application: 1 },
  { unique: true, partialFilterExpression: { revokedAt: null } }
);

// TTL – documents are removed the moment expiresAt is reached (approx. 30 days after expiry).
qrPassSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

const QrPass = mongoose.model('QrPass', qrPassSchema);
export default QrPass;
