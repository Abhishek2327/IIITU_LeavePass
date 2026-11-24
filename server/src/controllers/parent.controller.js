// Parent Portal OTP Controllers
// Implements verification request listing, OTP retrieval, verification, and resend.

import LeaveApplication, { LEAVE_STATUSES } from '../models/LeaveApplication.js';
import OtpChallenge from '../models/OtpChallenge.js';
import { getPlainOtp, verifyOtp, resendOtp } from '../services/otp.service.js';

/**
 * GET /api/parent/verification-requests
 * Returns pending parent verification requests for the authenticated parent.
 */
export const listVerificationRequests = async (req, res, next) => {
  try {
    const parent = req.user;
    const linkedStudentIds = parent.parentStudentIds || [];
    if (linkedStudentIds.length === 0) {
      return res.status(200).json({ success: true, data: [] });
    }

    const applications = await LeaveApplication.find({
      status: LEAVE_STATUSES.PENDING_PARENT,
      student: { $in: linkedStudentIds },
    }).sort({ createdAt: -1 });

    // Return a safe subset of fields
    const safe = applications.map((app) => ({
      id: app._id.toString(),
      applicationId: app.applicationId,
      studentName: app.studentName,
      studentId: app.studentId,
      hostel: app.hostel,
      room: app.room,
      leaveType: app.leaveType,
      startDate: app.startDate,
      endDate: app.endDate,
      status: app.status,
    }));

    return res.status(200).json({ success: true, data: safe });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/parent/verification-requests/:id/otp
 * Retrieves the current active OTP for the given application without creating a new one.
 */
export const getOtp = async (req, res, next) => {
  try {
    const { id } = req.params; // application _id
    const parentId = req.user._id;

    // Ownership & status check
    const app = await LeaveApplication.findById(id);
    if (!app) {
      return res.status(404).json({ status: 'error', message: 'Leave application not found.' });
    }
    if (app.status !== LEAVE_STATUSES.PENDING_PARENT) {
      return res.status(400).json({ status: 'error', message: 'Application is not awaiting parent verification.' });
    }
    const linked = (req.user.parentStudentIds || []).map((sid) => sid.toString());
    if (!linked.includes(app.student.toString())) {
      return res.status(403).json({ status: 'error', message: 'Access denied for this application.' });
    }

    const otp = await getPlainOtp(parentId, app._id);
    return res.status(200).json({ success: true, otp });
  } catch (error) {
    // Convert service errors to appropriate HTTP codes
    if (error.message.includes('not found')) {
      return res.status(404).json({ status: 'error', message: error.message });
    }
    return res.status(400).json({ status: 'error', message: error.message });
  }
};

/**
 * POST /api/parent/verification-requests/:id/verify-otp
 * Verify supplied OTP and, on success, transition application to PARENT_VERIFIED.
 */
export const verifyOtpHandler = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { otp, decision = 'approve', remarks = '' } = req.body || {};
    if (!otp || typeof otp !== 'string' || !otp.trim()) {
      return res.status(400).json({ status: 'error', message: 'OTP is required.' });
    }
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ status: 'error', message: 'Invalid decision. Must be approve or reject.' });
    }
    if (decision === 'reject' && (!remarks || !remarks.trim())) {
      return res.status(400).json({ status: 'error', message: 'Rejection reason is required.' });
    }

    const parentId = req.user._id;
    const app = await LeaveApplication.findById(id);
    if (!app) {
      return res.status(404).json({ status: 'error', message: 'Leave application not found.' });
    }
    if (app.status !== LEAVE_STATUSES.PENDING_PARENT) {
      return res.status(400).json({ status: 'error', message: 'Application is not awaiting parent verification.' });
    }
    const linked = (req.user.parentStudentIds || []).map((sid) => sid.toString());
    if (!linked.includes(app.student.toString())) {
      return res.status(403).json({ status: 'error', message: 'Access denied for this application.' });
    }

    // Verify OTP via service (will mark challenge used on success)
    let verification;
    try {
      verification = await verifyOtp(parentId, app._id, otp.trim());
    } catch (otpErr) {
      return res.status(400).json({ status: 'error', message: otpErr.message || 'Invalid OTP.' });
    }
    if (!verification.success) {
      const msg = verification.message || 'Invalid OTP';
      return res.status(400).json({ status: 'error', message: msg });
    }

    // Atomically update application status if still pending
    const now = new Date();
    const parentTitle = `${req.user.name} (${req.user.relationship || 'Guardian'})`;
    const cleanRemarks = typeof remarks === 'string' ? remarks.trim() : '';

    const updateDoc =
      decision === 'reject'
        ? {
            $set: {
              status: LEAVE_STATUSES.REJECTED,
              rejectedAt: now,
              rejectedBy: parentTitle,
              rejectionReason: cleanRemarks,
              parentVerifiedAt: now,
              parentVerificationMethod: 'Parent Portal OTP',
              parentVerifiedBy: parentTitle,
              parentVerificationNotes: cleanRemarks,
            },
            $push: {
              history: {
                stage: 'Rejected',
                timestamp: now,
                note: `Rejected via OTP by ${parentTitle}: ${cleanRemarks}`,
              },
            },
          }
        : {
            $set: {
              status: LEAVE_STATUSES.PARENT_VERIFIED,
              parentVerifiedAt: now,
              parentVerificationMethod: 'Parent Portal OTP',
              parentVerifiedBy: parentTitle,
              parentVerificationNotes: cleanRemarks || 'Approved via OTP verification.',
            },
            $push: {
              history: {
                stage: 'Parent Verification',
                timestamp: now,
                note: `Approved via OTP by ${parentTitle}.`,
              },
            },
          };

    const updated = await LeaveApplication.findOneAndUpdate(
      { _id: app._id, status: LEAVE_STATUSES.PENDING_PARENT },
      updateDoc,
      { new: true }
    );
    if (!updated) {
      return res.status(409).json({ status: 'error', message: 'Conflict: Application state changed concurrently.' });
    }

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/parent/verification-requests/:id/resend-otp
 * Generate a fresh OTP respecting cooldown.
 */
export const resendOtpHandler = async (req, res, next) => {
  try {
    const { id } = req.params;
    const parentId = req.user._id;
    const app = await LeaveApplication.findById(id);
    if (!app) {
      return res.status(404).json({ status: 'error', message: 'Leave application not found.' });
    }
    if (app.status !== LEAVE_STATUSES.PENDING_PARENT) {
      return res.status(400).json({ status: 'error', message: 'Application is not awaiting parent verification.' });
    }
    const linked = (req.user.parentStudentIds || []).map((sid) => sid.toString());
    if (!linked.includes(app.student.toString())) {
      return res.status(403).json({ status: 'error', message: 'Access denied for this application.' });
    }

    const result = await resendOtp(parentId, app._id);
    return res.status(200).json({ success: true, challengeId: result.challengeId, expiresAt: result.expiresAt });
  } catch (error) {
    // Service may throw cooldown error
    if (error.message.includes('cooldown')) {
      return res.status(429).json({ status: 'error', message: error.message });
    }
    return res.status(400).json({ status: 'error', message: error.message });
  }
};

