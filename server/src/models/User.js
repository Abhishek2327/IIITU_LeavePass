import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const USER_ROLES = ['student', 'parent', 'warden', 'head_warden', 'security', 'admin'];

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
      validate: {
        validator: (v) => emailRegex.test(v),
        message: (props) => `${props.value} is not a valid email address`,
      },
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // Invariant: Never select passwordHash by default in normal queries
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      enum: {
        values: USER_ROLES,
        message: '{VALUE} is not a recognized role',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    rollNumber: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
      set: (val) => (!val || val.trim() === '' ? undefined : val.trim().toUpperCase()),
    },
    department: {
      type: String,
      trim: true,
    },
    semester: {
      type: Number,
      min: [1, 'Semester must be at least 1'],
      max: [12, 'Semester cannot exceed 12'],
    },
    hostel: {
      type: String,
      trim: true,
    },
    roomNo: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    academicYear: {
      type: String,
      trim: true,
    },
    parentName: {
      type: String,
      trim: true,
    },
    parentPhone: {
      type: String,
      trim: true,
    },
    deactivationReason: {
      type: String,
      enum: [
        'Graduated / Passed Out',
        'Hostel Vacated',
        'Transferred to Another Institution',
        'Discontinued Studies',
        'Suspended',
        'Deleted by Administrator',
        'Other',
        null,
      ],
      default: null,
    },
    deactivationRemarks: { type: String, trim: true, default: '' },
    deactivatedAt: { type: Date, default: null },
    deactivatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    deactivatedByName: { type: String, trim: true, default: '' },
    previousHostel: { type: String, trim: true, default: '' },
    previousRoom: { type: String, trim: true, default: '' },
    reactivatedAt: { type: Date, default: null },
    reactivatedByName: { type: String, trim: true, default: '' },
    accountAuditHistory: [
      {
        action: { type: String, required: true },
        reason: { type: String, default: '' },
        remarks: { type: String, default: '' },
        performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        performedByName: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    parentStudentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    relationship: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        ret.id = ret._id.toString();
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        ret.id = ret._id.toString();
        return ret;
      },
    },
  }
);

// Pre-save hook: deduplicate parentStudentIds and enforce strict relationship integrity
userSchema.pre('save', async function (next) {
  // Prohibit non-parent users from storing parentStudentIds
  if (this.role !== 'parent' && this.parentStudentIds && this.parentStudentIds.length > 0) {
    return next(new Error('Only users with role parent can have parentStudentIds.'));
  }

  if (this.parentStudentIds && this.parentStudentIds.length > 0) {
    const stringIds = this.parentStudentIds.map((id) => id.toString());
    const uniqueIds = Array.from(new Set(stringIds));
    this.parentStudentIds = uniqueIds;

    // Validate that each referenced ID exists in the database and has role === 'student'
    const UserModel = this.constructor;
    const students = await UserModel.find({
      _id: { $in: uniqueIds },
      role: 'student',
    }).select('_id role');

    if (students.length !== uniqueIds.length) {
      return next(
        new Error(
          'Relationship validation failed: One or more referenced students do not exist or do not have role student.'
        )
      );
    }
  }

  next();
});

/**
 * Compares candidate plaintext password against hashed password asynchronously.
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!candidatePassword || typeof candidatePassword !== 'string') {
    return false;
  }
  if (!this.passwordHash) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

/**
 * Returns safe serializable representation strictly omitting passwordHash.
 */
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.__v;
  if (obj.rollNumber && !obj.studentId) obj.studentId = obj.rollNumber;
  if (obj.roomNo && !obj.room) obj.room = obj.roomNo;
  if (obj.phone && !obj.mobile) obj.mobile = obj.phone;
  return obj;
};

/**
 * Static utility to hash passwords before document instantiation.
 */
userSchema.statics.hashPassword = async function (plainPassword) {
  if (!plainPassword || typeof plainPassword !== 'string') {
    throw new Error('Password must be a non-empty string');
  }
  const saltRounds = 10;
  return bcrypt.hash(plainPassword, saltRounds);
};

const User = mongoose.model('User', userSchema);

export default User;

