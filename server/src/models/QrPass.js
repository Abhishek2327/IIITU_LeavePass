import mongoose from 'mongoose';


/**
 * QrPass model – represents a short‑lived QR token used to verify a leave
 * application at a security gate.
 *
 * Fields:
 *   - application: Ref to LeaveApplication (required)
 *   - student: Ref to User (required) – the student the token belongs to
 *   - tokenHash: SHA‑256 hash of the randomly generated plain token (required, unique)
 *   - expiresAt: Date when the token becomes invalid (TTL index)
 *   - revokedAt: Date when the token is manually revoked (null = active)
 *   - createdAt / updatedAt: managed by timestamps
 *
 * Indexes:
 *   • Unique on tokenHash – ensures no two passes share the same hash.
 *   • Partial unique on application where revokedAt === null – at most one active
 *     pass per application. Expired documents are removed by the TTL index, so a
 *     new pass can be inserted after expiration.
 *   • TTL index on expiresAt – documents become eligible for automatic deletion ~30 days after the `expiresAt` value. The service must still explicitly check expiration before accepting a token.
 */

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
        delete ret.tokenHash; // never expose hash in API responses
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.tokenHash;
        return ret;
      },
    },
  }
);

// Unique hash for the token value
// Unique hash for the token value
qrPassSchema.index({ tokenHash: 1 }, { unique: true });

// At most one *active* pass per application (revokedAt == null). Expired passes are
// removed by the TTL index, allowing a new one to be created.
qrPassSchema.index(
  { application: 1 },
  { unique: true, partialFilterExpression: { revokedAt: null } }
);

// TTL – documents are removed the moment expiresAt is reached.
qrPassSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

const QrPass = mongoose.model('QrPass', qrPassSchema);
export default QrPass;

