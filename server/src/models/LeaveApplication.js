import mongoose from 'mongoose';
import crypto from 'crypto';

export const LEAVE_STATUSES = {
  DRAFT: 'Draft',
  PENDING_PARENT: 'Pending Parent Verification',
  PARENT_VERIFIED: 'Parent Verified',
  PENDING_WARDEN: 'Pending Warden Approval',
  PENDING_HEAD_WARDEN: 'Pending Head Warden Approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  EXIT_RECORDED: 'Exit Recorded',
  RETURNED: 'Returned',
  COMPLETED: 'Completed',
};

export const LEAVE_TYPES = [
  'Home Visit',
  'Medical',
  'Emergency',
  'Academic',
  'Other',
];

const historyItemSchema = new mongoose.Schema(
  {
    stage: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const leaveApplicationSchema = new mongoose.Schema(
  {
    applicationId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      uppercase: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },
    studentId: {
      type: String,
      required: [true, 'Student roll number / ID is required'],
      trim: true,
      index: true,
    },
    studentName: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
    },
    hostel: {
      type: String,
      required: [true, 'Hostel is required'],
      trim: true,
      index: true,
    },
    room: {
      type: String,
      required: [true, 'Room number is required'],
      trim: true,
    },
    leaveType: {
      type: String,
      required: [true, 'Leave type is required'],
      enum: {
        values: LEAVE_TYPES,
        message: '{VALUE} is not a recognized leave type',
      },
    },
    startDate: {
      type: String,
      required: [true, 'Start date is required'],
      trim: true,
    },
    startTime: {
      type: String,
      default: '08:00',
      trim: true,
    },
    endDate: {
      type: String,
      required: [true, 'End date is required'],
      trim: true,
    },
    expectedReturnTime: {
      type: String,
      default: '20:00',
      trim: true,
    },
    destination: {
      type: String,
      required: [true, 'Destination is required'],
      trim: true,
    },
    reason: {
      type: String,
      required: [true, 'Reason is required'],
      trim: true,
      minlength: [10, 'Reason must be at least 10 characters long'],
    },
    parentName: {
      type: String,
      required: [true, 'Parent / Guardian name is required'],
      trim: true,
    },
    parentPhone: {
      type: String,
      required: [true, 'Parent / Guardian phone number is required'],
      trim: true,
      minlength: [10, 'Valid 10-digit mobile number required'],
    },
    supportingDoc: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(LEAVE_STATUSES),
      default: LEAVE_STATUSES.PENDING_PARENT,
      index: true,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    // Parent verification details
    parentVerifiedAt: { type: Date, default: null },
    parentVerificationMethod: { type: String, default: null },
    parentVerifiedBy: { type: String, default: null },
    parentVerificationNotes: { type: String, default: null },
    // Warden recommendation details
    wardenApprovedAt: { type: Date, default: null },
    wardenApprovedBy: { type: String, default: null },
    wardenRemarks: { type: String, default: null },
    // Head Warden final approval details
    headWardenApprovedAt: { type: Date, default: null },
    headWardenApprovedBy: { type: String, default: null },
    headWardenRemarks: { type: String, default: null },
    leaveToken: {
      type: String,
      sparse: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    tokenExpiresAt: { type: Date, default: null },
    // Security exit details
    exitRecordedAt: { type: Date, default: null },
    exitGate: { type: String, default: null },
    exitSecurityGuard: { type: String, default: null },
    // Security return details
    returnRecordedAt: { type: Date, default: null },
    returnGate: { type: String, default: null },
    returnSecurityGuard: { type: String, default: null },
    returnRemarks: { type: String, default: null },
    // Rejection details
    rejectedAt: { type: Date, default: null },
    rejectedBy: { type: String, default: null },
    rejectionReason: { type: String, default: null },
    history: [historyItemSchema],
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret.applicationId || ret._id.toString();
        ret._id = ret._id.toString();
        if (ret.student) ret.student = ret.student.toString();
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        ret.id = ret.applicationId || ret._id.toString();
        ret._id = ret._id.toString();
        if (ret.student) ret.student = ret.student.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound queries optimization
leaveApplicationSchema.index({ student: 1, createdAt: -1 });
leaveApplicationSchema.index({ studentId: 1, createdAt: -1 });
leaveApplicationSchema.index({ status: 1, hostel: 1 });
leaveApplicationSchema.index({ startDate: 1, endDate: 1 });

/**
 * Generates cryptographically unpredictable Application ID (e.g. LA-2026-F4B892).
 */
leaveApplicationSchema.statics.generateApplicationId = function () {
  const year = new Date().getFullYear();
  const hex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `LA-${year}-${hex}`;
};

/**
 * Generates cryptographically secure unpredictable Leave Pass Token (e.g. LP-2026-E8A1054C).
 */
leaveApplicationSchema.statics.generateLeaveToken = function () {
  const year = new Date().getFullYear();
  const hex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `LP-${year}-${hex}`;
};

const LeaveApplication = mongoose.model('LeaveApplication', leaveApplicationSchema);

export default LeaveApplication;
