import mongoose from 'mongoose';
import LeaveApplication, { LEAVE_STATUSES } from '../models/LeaveApplication.js';

/**
 * Helper to safely find application by either MongoDB _id or human-readable applicationId
 */
const findApplication = async (idParam) => {
  if (!idParam) return null;
  const trimmed = idParam.trim();
  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    return LeaveApplication.findOne({
      $or: [{ _id: trimmed }, { applicationId: trimmed.toUpperCase() }],
    });
  }
  return LeaveApplication.findOne({ applicationId: trimmed.toUpperCase() });
};

/**
 * Sanitizes application representation for security gate terminals,
 * preventing exposure of unnecessary personal contact or confidential notes.
 */
const sanitizeAppForSecurity = (app) => ({
  id: app.applicationId,
  studentName: app.studentName,
  studentId: app.studentId,
  hostel: app.hostel,
  room: app.room,
  leaveType: app.leaveType,
  destination: app.destination,
  startDate: app.startDate,
  startTime: app.startTime,
  endDate: app.endDate,
  expectedReturnTime: app.expectedReturnTime,
  status: app.status,
  leaveToken: app.leaveToken,
  tokenExpiresAt: app.tokenExpiresAt,
  exitRecordedAt: app.exitRecordedAt,
  returnRecordedAt: app.returnRecordedAt,
});

/**
 * POST /api/leaves
 * Student creates a new leave application (Draft or Submitted).
 * Student identity is strictly derived from req.user.
 */
export const createLeaveApplication = async (req, res, next) => {
  try {
    const {
      leaveType,
      startDate,
      startTime = '08:00',
      endDate,
      expectedReturnTime = '20:00',
      destination,
      reason,
      parentName,
      parentPhone,
      supportingDoc = null,
      isDraft = false,
    } = req.body || {};

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    // Strict validation if not saving as draft
    if (!isDraft) {
      if (!startDate || !endDate) {
        return res.status(400).json({
          status: 'error',
          message: 'Start date and end date are required.',
        });
      }

      if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
        return res.status(400).json({
          status: 'error',
          message: 'Dates must be in valid YYYY-MM-DD format.',
        });
      }

      if (startDate > endDate) {
        return res.status(400).json({
          status: 'error',
          message: 'Return date cannot be earlier than start date.',
        });
      }

      if (startDate === endDate && startTime >= expectedReturnTime) {
        return res.status(400).json({
          status: 'error',
          message: 'Expected return time must be after departure time for same-day travel.',
        });
      }

      if (!destination || typeof destination !== 'string' || !destination.trim()) {
        return res.status(400).json({
          status: 'error',
          message: 'Destination is required.',
        });
      }

      if (!reason || typeof reason !== 'string' || reason.trim().length < 10) {
        return res.status(400).json({
          status: 'error',
          message: 'Reason must be at least 10 characters long.',
        });
      }

      if (!parentName || typeof parentName !== 'string' || !parentName.trim()) {
        return res.status(400).json({
          status: 'error',
          message: 'Parent / Guardian name is required.',
        });
      }

      if (!parentPhone || typeof parentPhone !== 'string' || parentPhone.trim().length < 10) {
        return res.status(400).json({
          status: 'error',
          message: 'Valid 10-digit parent mobile number is required.',
        });
      }
    }

    const applicationId = LeaveApplication.generateApplicationId();
    const status = isDraft ? LEAVE_STATUSES.DRAFT : LEAVE_STATUSES.PENDING_PARENT;
    const now = new Date();

    const initialHistory = [
      {
        stage: isDraft ? 'Draft Saved' : 'Application Submitted',
        timestamp: now,
        note: isDraft
          ? 'Draft saved by student'
          : 'Submitted by student for parent verification',
      },
    ];

    // Identity strictly derived from authenticated user session
    const application = await LeaveApplication.create({
      applicationId,
      student: req.user._id,
      studentId: req.user.rollNumber || 'STUDENT',
      studentName: req.user.name,
      hostel: req.body.hostel || req.user.hostel || 'Hostel',
      room: req.body.room || req.user.roomNo || 'N/A',
      leaveType: leaveType || 'Home Visit',
      startDate: startDate || new Date().toISOString().split('T')[0],
      startTime,
      endDate: endDate || new Date().toISOString().split('T')[0],
      expectedReturnTime,
      destination: destination ? destination.trim() : 'Destination',
      reason: reason ? reason.trim() : 'Draft reason',
      parentName: parentName ? parentName.trim() : 'Parent',
      parentPhone: parentPhone ? parentPhone.trim() : '9876543210',
      supportingDoc,
      status,
      submittedAt: now,
      history: initialHistory,
    });

    return res.status(201).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/leaves
 * Role-scoped retrieval of leave applications.
 */
export const getApplications = async (req, res, next) => {
  try {
    const { status, hostel, search, studentId } = req.query;
    const filter = {};

    // Role-based visibility scoping
    if (req.user.role === 'student') {
      // Students can ONLY view their own applications
      filter.student = req.user._id;
    } else if (req.user.role === 'parent') {
      // Parents can ONLY view applications for their verified linked students
      const linkedStudentIds = req.user.parentStudentIds || [];
      if (linkedStudentIds.length === 0) {
        return res.status(200).json({ success: true, data: [] });
      }
      filter.student = { $in: linkedStudentIds };
    } else if (req.user.role === 'warden') {
      // Wardens are strictly restricted to their assigned hostel if configured
      if (req.user.hostel) {
        filter.hostel = req.user.hostel;
      } else if (hostel && hostel !== 'All') {
        filter.hostel = hostel;
      }
    } else {
      // head_warden, security, admin can view all or filter by hostel
      if (hostel && hostel !== 'All') {
        filter.hostel = hostel;
      }
    }

    // Additional query filters
    if (status && status !== 'All') {
      filter.status = status;
    }

    if (studentId && req.user.role !== 'student') {
      filter.studentId = studentId.toUpperCase();
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { applicationId: { $regex: q, $options: 'i' } },
        { studentName: { $regex: q, $options: 'i' } },
        { studentId: { $regex: q, $options: 'i' } },
        { leaveType: { $regex: q, $options: 'i' } },
        { destination: { $regex: q, $options: 'i' } },
      ];
    }

    const applications = await LeaveApplication.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: applications,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/leaves/:id
 * Retrieve single application with ownership and authorization checks.
 */
export const getApplicationById = async (req, res, next) => {
  try {
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    // Role-based privacy verification
    if (req.user.role === 'student') {
      if (app.student.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          status: 'error',
          message: 'Access Denied: You cannot view leave records of another student.',
        });
      }
    } else if (req.user.role === 'parent') {
      const linked = (req.user.parentStudentIds || []).map((id) => id.toString());
      if (!linked.includes(app.student.toString())) {
        return res.status(403).json({
          status: 'error',
          message: 'Access Denied: You do not have guardian authorization for this student.',
        });
      }
    } else if (req.user.role === 'warden') {
      // Resident warden cannot view applications outside their assigned hostel
      if (req.user.hostel && app.hostel !== req.user.hostel) {
        return res.status(403).json({
          status: 'error',
          message: `Access Denied: You are assigned to ${req.user.hostel} and cannot access records for ${app.hostel}.`,
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: app,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/leaves/:id/verify-parent
 * Warden verifies guardian consent (e.g. phone call or in-person verification).
 * Uses atomic conditional update to prevent race conditions.
 */
export const verifyParentConsent = async (req, res, next) => {
  try {
    const { method = 'Phone Call Confirmation', notes = '' } = req.body || {};
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    // Warden hostel jurisdiction check
    if (req.user.role === 'warden' && req.user.hostel && app.hostel !== req.user.hostel) {
      return res.status(403).json({
        status: 'error',
        message: `Access Denied: You are assigned to ${req.user.hostel} and cannot process requests for ${app.hostel}.`,
      });
    }

    if (app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot verify parent consent on an already rejected application.',
      });
    }

    if (app.parentVerifiedAt) {
      return res.status(400).json({
        status: 'error',
        message: 'Parent consent has already been verified for this application.',
      });
    }

    const now = new Date();
    const verifiedBy = `${req.user.name} (${req.user.role === 'head_warden' ? 'Head Warden' : 'Warden'})`;

    // Atomic conditional update ensuring status has not transitioned concurrently
    const updated = await LeaveApplication.findOneAndUpdate(
      {
        _id: app._id,
        parentVerifiedAt: null,
        status: LEAVE_STATUSES.PENDING_PARENT,
      },
      {
        $set: {
          status: LEAVE_STATUSES.PARENT_VERIFIED,
          parentVerifiedAt: now,
          parentVerificationMethod: method,
          parentVerifiedBy: verifiedBy,
          parentVerificationNotes: notes || 'Parent verbal consent verified.',
        },
        $push: {
          history: {
            stage: 'Parent Verification',
            timestamp: now,
            note: `Verified via ${method} by ${verifiedBy}. ${notes}`.trim(),
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        status: 'error',
        message: 'Conflict: This application has already been processed or modified concurrently.',
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/leaves/:id/parent-respond
 * Parent responds directly to verification request via OTP.
 * Uses atomic conditional update to prevent double-approval or race with warden rejection.
 */
export const parentRespond = async (req, res, next) => {
  try {
    const { decision, remarks = '', otp } = req.body || {};
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    // Ownership check: Parent must be linked to this student
    const linked = (req.user.parentStudentIds || []).map((id) => id.toString());
    if (!linked.includes(app.student.toString())) {
      return res.status(403).json({
        status: 'error',
        message: 'Access Denied: You cannot respond to a request for an unlinked student.',
      });
    }

    // State check
    if (app.parentVerifiedAt || app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(400).json({
        status: 'error',
        message: 'A decision has already been submitted for this leave application.',
      });
    }

    if (app.status !== LEAVE_STATUSES.PENDING_PARENT) {
      return res.status(400).json({
        status: 'error',
        message: 'Application is not awaiting parent verification.',
      });
    }

    const now = new Date();
    const parentTitle = `${req.user.name} (${req.user.relationship || 'Guardian'})`;

    if (decision === 'approve') {
      if (!otp) {
        return res.status(400).json({
          status: 'error',
          message: 'OTP is required for approval.',
        });
      }

      // Verify OTP via service; will mark challenge used on success
      const { verifyOtp } = await import('../services/otp.service.js');
      try {
        const verification = await verifyOtp(req.user._id, app._id, otp);
        if (!verification.success) {
          return res.status(400).json({
            status: 'error',
            message: verification.message || 'Invalid OTP',
          });
        }
      } catch (e) {
        return res.status(400).json({
          status: 'error',
          message: e.message,
        });
      }

      // Atomic conditional update ensuring still in PENDING_PARENT
      const updated = await LeaveApplication.findOneAndUpdate(
        { _id: app._id, status: LEAVE_STATUSES.PENDING_PARENT },
        {
          $set: {
            status: LEAVE_STATUSES.PARENT_VERIFIED,
            parentVerifiedAt: now,
            parentVerificationMethod: 'Parent Portal OTP',
            parentVerifiedBy: parentTitle,
            parentVerificationNotes: remarks || 'Approved by guardian via OTP.',
          },
          $push: { history: { stage: 'Parent Verification', timestamp: now, note: `Approved via Parent Portal OTP by ${parentTitle}. Forwarded to Hostel Warden.` } },
        },
        { new: true }
      );
      if (!updated) {
        return res.status(409).json({
          status: 'error',
          message: 'Conflict: A decision has already been recorded for this application.',
        });
      }
      return res.status(200).json({ success: true, data: updated });
    } else if (decision === 'reject') {
      if (!remarks || typeof remarks !== 'string' || remarks.trim().length < 5) {
        return res.status(400).json({
          status: 'error',
          message: 'A non-empty rejection reason of at least 5 characters is required.',
        });
      }
      const updated = await LeaveApplication.findOneAndUpdate(
        { _id: app._id, status: LEAVE_STATUSES.PENDING_PARENT },
        {
          $set: {
            status: LEAVE_STATUSES.REJECTED,
            rejectedAt: now,
            rejectedBy: parentTitle,
            rejectionReason: remarks.trim(),
          },
          $push: { history: { stage: 'Rejected', timestamp: now, note: `Rejected by Parent/Guardian (${req.user.name}): ${remarks.trim()}` } },
        },
        { new: true }
      );
      if (!updated) {
        return res.status(409).json({
          status: 'error',
          message: 'Conflict: A decision has already been recorded for this application.',
        });
      }
      return res.status(200).json({ success: true, data: updated });
    } else {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid decision. Must be "approve" or "reject".',
      });
    }
  } catch (error) {
    next(error);
  }
};
  try {
    const { decision, remarks = '', otpVerified = false } = req.body || {};
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    // Ownership check: Parent must be linked to this student
    const linked = (req.user.parentStudentIds || []).map((id) => id.toString());
    if (!linked.includes(app.student.toString())) {
      return res.status(403).json({
        status: 'error',
        message: 'Access Denied: You cannot respond to a request for an unlinked student.',
      });
    }

    // State check
    if (app.parentVerifiedAt || app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(400).json({
        status: 'error',
        message: 'A decision has already been submitted for this leave application.',
      });
    }

    if (app.status !== LEAVE_STATUSES.PENDING_PARENT) {
      return res.status(400).json({
        status: 'error',
        message: 'Application is not awaiting parent verification.',
      });
    }

    const now = new Date();
    const parentTitle = `${req.user.name} (${req.user.relationship || 'Guardian'})`;

    if (decision === 'approve') {
      if (!otpVerified) {
        return res.status(400).json({
          status: 'error',
          message: 'OTP verification is required before approving a leave request.',
        });
      }

      // Atomic conditional update ensuring still in PENDING_PARENT
      const updated = await LeaveApplication.findOneAndUpdate(
        {
          _id: app._id,
          status: LEAVE_STATUSES.PENDING_PARENT,
        },
        {
          $set: {
            status: LEAVE_STATUSES.PARENT_VERIFIED,
            parentVerifiedAt: now,
            parentVerificationMethod: 'Parent Portal OTP',
            parentVerifiedBy: parentTitle,
            parentVerificationNotes: remarks || 'Approved by guardian via OTP.',
          },
          $push: {
            history: {
              stage: 'Parent Verification',
              timestamp: now,
              note: `Approved via Parent Portal OTP by ${parentTitle}. Forwarded to Hostel Warden.`,
            },
          },
        },
        { new: true }
      );

      if (!updated) {
        return res.status(409).json({
          status: 'error',
          message: 'Conflict: A decision has already been recorded for this application.',
        });
      }

      return res.status(200).json({
        success: true,
        data: updated,
      });
    } else if (decision === 'reject') {
      if (!remarks || typeof remarks !== 'string' || remarks.trim().length < 5) {
        return res.status(400).json({
          status: 'error',
          message: 'A non-empty rejection reason of at least 5 characters is required.',
        });
      }

      // Atomic conditional update for rejection
      const updated = await LeaveApplication.findOneAndUpdate(
        {
          _id: app._id,
          status: LEAVE_STATUSES.PENDING_PARENT,
        },
        {
          $set: {
            status: LEAVE_STATUSES.REJECTED,
            rejectedAt: now,
            rejectedBy: parentTitle,
            rejectionReason: remarks.trim(),
          },
          $push: {
            history: {
              stage: 'Rejected',
              timestamp: now,
              note: `Rejected by Parent/Guardian (${req.user.name}): ${remarks.trim()}`,
            },
          },
        },
        { new: true }
      );

      if (!updated) {
        return res.status(409).json({
          status: 'error',
          message: 'Conflict: A decision has already been recorded for this application.',
        });
      }

      return res.status(200).json({
        success: true,
        data: updated,
      });
    } else {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid decision. Must be "approve" or "reject".',
      });
    }
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/leaves/:id/approve-warden
 * Warden approval forwards application to Head Warden.
 * Uses atomic conditional update to eliminate race conditions.
 */
export const approveByWarden = async (req, res, next) => {
  try {
    const { remarks = 'Recommended for approval' } = req.body || {};
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    // Warden hostel jurisdiction check
    if (req.user.role === 'warden' && req.user.hostel && app.hostel !== req.user.hostel) {
      return res.status(403).json({
        status: 'error',
        message: `Access Denied: You are assigned to ${req.user.hostel} and cannot process requests for ${app.hostel}.`,
      });
    }

    if (app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot approve a rejected application.',
      });
    }

    // Invariant: Parent verification must precede warden recommendation
    if (!app.parentVerifiedAt && app.status === LEAVE_STATUSES.PENDING_PARENT) {
      return res.status(400).json({
        status: 'error',
        message: 'Parent verification must be completed before Warden recommendation.',
      });
    }

    if (app.wardenApprovedAt) {
      return res.status(400).json({
        status: 'error',
        message: 'Warden approval has already been granted for this application.',
      });
    }

    const now = new Date();

    // Atomic conditional update ensuring state is still PARENT_VERIFIED and unapproved by warden
    const updated = await LeaveApplication.findOneAndUpdate(
      {
        _id: app._id,
        wardenApprovedAt: null,
        status: LEAVE_STATUSES.PARENT_VERIFIED,
      },
      {
        $set: {
          status: LEAVE_STATUSES.PENDING_HEAD_WARDEN,
          wardenApprovedAt: now,
          wardenApprovedBy: req.user.name,
          wardenRemarks: remarks,
        },
        $push: {
          history: {
            stage: 'Warden Approval',
            timestamp: now,
            note: `Approved by ${req.user.name}: ${remarks}`,
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        status: 'error',
        message: 'Conflict: Warden approval has already been granted or application state has changed.',
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/leaves/:id/approve-head-warden
 * Head Warden final approval: generates cryptographically secure Leave Pass and token.
 * Uses atomic conditional update to guarantee token uniqueness and single approval.
 */
export const approveByHeadWarden = async (req, res, next) => {
  const mongoose = await import('mongoose');
  const { generatePass } = await import('../services/qrPass.service.js');
  try {
    const { remarks = 'Approved. Obey hostel return curfew.' } = req.body || {};
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    if (app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot approve a rejected application.',
      });
    }

    // Invariant: Warden recommendation required before final Head Warden approval
    if (app.status !== LEAVE_STATUSES.PENDING_HEAD_WARDEN && !app.wardenApprovedAt) {
      return res.status(400).json({
        status: 'error',
        message: 'Warden recommendation is required prior to final Head Warden approval.',
      });
    }

    if (app.status === LEAVE_STATUSES.APPROVED || app.leaveToken) {
      return res.status(400).json({
        status: 'error',
        message: 'Final approval has already been granted for this application.',
      });
    }

    // Start a session to combine pass generation and application update atomically
    const session = await mongoose.startSession();
    try {
      let plainToken;
      const now = new Date();
      await session.withTransaction(async () => {
        // Re‑fetch within transaction to ensure consistent state
        const appInTx = await LeaveApplication.findOne({
          _id: app._id,
          headWardenApprovedAt: null,
          status: LEAVE_STATUSES.PENDING_HEAD_WARDEN,
        }).session(session);
        if (!appInTx) {
          throw new Error('Application state changed during approval');
        }
        // Generate secure QR pass using the same session
        plainToken = await generatePass(appInTx._id, {}, session);
        // Update application atomically (no legacy token fields)
        const updateResult = await LeaveApplication.updateOne(
          { _id: appInTx._id, headWardenApprovedAt: null, status: LEAVE_STATUSES.PENDING_HEAD_WARDEN },
          {
            $set: {
              status: LEAVE_STATUSES.APPROVED,
              headWardenApprovedAt: now,
              headWardenApprovedBy: req.user.name,
              headWardenRemarks: remarks,
            },
            $push: {
              history: {
                $each: [
                  {
                    stage: 'Head Warden Approval',
                    timestamp: now,
                    note: `Final Approval granted by ${req.user.name}: ${remarks}`,
                  },
                  {
                    stage: 'Leave Pass Generated',
                    timestamp: now,
                    note: `Digital Pass issued`,
                  },
                ],
              },
            },
          },
          { session }
        );
        if (updateResult.matchedCount === 0) {
          // No document matched – likely concurrent state change.
          throw new Error('ApprovalConflict');
        }
          { _id: appInTx._id, headWardenApprovedAt: null, status: LEAVE_STATUSES.PENDING_HEAD_WARDEN },
          {
            $set: {
              status: LEAVE_STATUSES.APPROVED,
              headWardenApprovedAt: now,
              headWardenApprovedBy: req.user.name,
              headWardenRemarks: remarks,
            },
            $push: {
              history: {
                $each: [
                  {
                    stage: 'Head Warden Approval',
                    timestamp: now,
                    note: `Final Approval granted by ${req.user.name}: ${remarks}`,
                  },
                  {
                    stage: 'Leave Pass Generated',
                    timestamp: now,
                    note: `Digital Pass issued`,
                  },
                ],
              },
            },
          },
          { session }
        );
      });
      // Fetch updated application to return to client (without exposing token)
      const updated = await LeaveApplication.findById(app._id);
      return res.status(200).json({
        success: true,
        data: updated,
        // Plain token can be sent to the client if needed (omitted per spec)
      });
    } finally {
      await session.endSession();
    }
  } catch (error) {
    next(error);
  }
};
  try {
    const { remarks = 'Approved. Obey hostel return curfew.' } = req.body || {};
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    if (app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot approve a rejected application.',
      });
    }

    // Invariant: Warden recommendation required before final Head Warden approval
    if (app.status !== LEAVE_STATUSES.PENDING_HEAD_WARDEN && !app.wardenApprovedAt) {
      return res.status(400).json({
        status: 'error',
        message: 'Warden recommendation is required prior to final Head Warden approval.',
      });
    }

    if (app.status === LEAVE_STATUSES.APPROVED || app.leaveToken) {
      return res.status(400).json({
        status: 'error',
        message: 'Final approval has already been granted for this application.',
      });
    }

    const token = LeaveApplication.generateLeaveToken();
    const now = new Date();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Atomic conditional update ensuring still in PENDING_HEAD_WARDEN
    const updated = await LeaveApplication.findOneAndUpdate(
      {
        _id: app._id,
        headWardenApprovedAt: null,
        status: LEAVE_STATUSES.PENDING_HEAD_WARDEN,
      },
      {
        $set: {
          status: LEAVE_STATUSES.APPROVED,
          headWardenApprovedAt: now,
          headWardenApprovedBy: req.user.name,
          headWardenRemarks: remarks,
          leaveToken: token,
          tokenExpiresAt: expiresAt,
        },
        $push: {
          history: {
            $each: [
              {
                stage: 'Head Warden Approval',
                timestamp: now,
                note: `Final Approval granted by ${req.user.name}: ${remarks}`,
              },
              {
                stage: 'Leave Pass Generated',
                timestamp: now,
                note: `Digital Pass issued with secure Token: ${token}`,
              },
            ],
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        status: 'error',
        message: 'Conflict: Final approval has already been granted or application state has changed.',
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/leaves/:id/reject
 * Reject application with mandatory recorded reason.
 * Uses atomic conditional update to ensure application cannot be rejected once student has exited.
 */
export const rejectApplication = async (req, res, next) => {
  try {
    const { reason } = req.body || {};

    if (!reason || typeof reason !== 'string' || reason.trim().length < 5) {
      return res.status(400).json({
        status: 'error',
        message: 'A rejection reason of at least 5 characters is required.',
      });
    }

    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    // Warden hostel jurisdiction check
    if (req.user.role === 'warden' && req.user.hostel && app.hostel !== req.user.hostel) {
      return res.status(403).json({
        status: 'error',
        message: `Access Denied: You are assigned to ${req.user.hostel} and cannot process requests for ${app.hostel}.`,
      });
    }

    if (app.status === LEAVE_STATUSES.COMPLETED) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot reject an already completed leave cycle.',
      });
    }

    if (app.status === LEAVE_STATUSES.EXIT_RECORDED) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot reject application while student is already off campus.',
      });
    }

    if (app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(400).json({
        status: 'error',
        message: 'Application has already been rejected.',
      });
    }

    const now = new Date();
    const rejectedBy = `${req.user.name} (${req.user.role === 'head_warden' ? 'Head Warden' : 'Warden'})`;

    // Atomic conditional update ensuring not in EXIT_RECORDED or COMPLETED
    const updated = await LeaveApplication.findOneAndUpdate(
      {
        _id: app._id,
        status: {
          $nin: [
            LEAVE_STATUSES.REJECTED,
            LEAVE_STATUSES.EXIT_RECORDED,
            LEAVE_STATUSES.COMPLETED,
          ],
        },
      },
      {
        $set: {
          status: LEAVE_STATUSES.REJECTED,
          rejectedAt: now,
          rejectedBy,
          rejectionReason: reason.trim(),
        },
        $push: {
          history: {
            stage: 'Rejected',
            timestamp: now,
            note: `Rejected by ${rejectedBy}: ${reason.trim()}`,
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        status: 'error',
        message: 'Conflict: Application cannot be rejected in its current state.',
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/leaves/validate-token/:token
 * Security terminal scans or looks up a pass by token or application ID.
 * Enforces token expiration and avoids disclosing sensitive student PII.
 */
export const validatePassToken = async (req, res, next) => {
  try {
    const tokenParam = (req.params.token || '').trim().toUpperCase();

    if (!tokenParam) {
      return res.status(400).json({
        status: 'error',
        message: 'Token parameter is required.',
      });
    }

    const app = await LeaveApplication.findOne({
      $or: [{ leaveToken: tokenParam }, { applicationId: tokenParam }],
    });

    if (!app) {
      return res.status(200).json({
        success: true,
        data: {
          status: 'INVALID',
          message: 'Invalid Pass: No record found for this token or QR code.',
          token: tokenParam,
        },
      });
    }

    if (app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(200).json({
        success: true,
        data: {
          status: 'REVOKED',
          message: 'This leave pass was REJECTED/REVOKED by administration.',
          application: sanitizeAppForSecurity(app),
          token: tokenParam,
        },
      });
    }

    if (app.status === LEAVE_STATUSES.COMPLETED) {
      return res.status(200).json({
        success: true,
        data: {
          status: 'ALREADY_USED',
          message: 'This leave pass has already been used and completed.',
          application: sanitizeAppForSecurity(app),
          token: tokenParam,
        },
      });
    }

    if (app.status === LEAVE_STATUSES.EXIT_RECORDED) {
      return res.status(200).json({
        success: true,
        data: {
          status: 'VALID_FOR_RETURN',
          message: 'Student has already exited campus. Ready to record Return.',
          application: sanitizeAppForSecurity(app),
          token: tokenParam,
        },
      });
    }

    // Enforce token expiration
    if (app.tokenExpiresAt && new Date() > new Date(app.tokenExpiresAt)) {
      return res.status(200).json({
        success: true,
        data: {
          status: 'EXPIRED',
          message: 'This leave pass has expired. Exit is not permitted.',
          application: sanitizeAppForSecurity(app),
          token: tokenParam,
        },
      });
    }

    if (app.status === LEAVE_STATUSES.APPROVED) {
      return res.status(200).json({
        success: true,
        data: {
          status: 'VALID',
          message: 'Verified! Student is authorized to leave campus.',
          application: sanitizeAppForSecurity(app),
          token: tokenParam,
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        status: 'PENDING_APPROVAL',
        message: `Leave is still pending (${app.status}). Exit NOT permitted.`,
        application: sanitizeAppForSecurity(app),
        token: tokenParam,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/leaves/:id/record-exit
 * Security terminal logs student exit through campus gate.
 * Enforces token expiration and atomic conditional state update.
 */
export const recordExit = async (req, res, next) => {
  try {
    const { gate = 'Gate #1 (Main)' } = req.body || {};
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    if (app.status === LEAVE_STATUSES.EXIT_RECORDED || app.exitRecordedAt) {
      return res.status(400).json({
        status: 'error',
        message: `Exit has already been recorded for ${app.studentName}.`,
      });
    }

    if (app.status === LEAVE_STATUSES.COMPLETED) {
      return res.status(400).json({
        status: 'error',
        message: 'This leave pass has already been used and completed.',
      });
    }

    if (app.status === LEAVE_STATUSES.REJECTED) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot record exit: Leave application is rejected.',
      });
    }

    if (app.status !== LEAVE_STATUSES.APPROVED) {
      return res.status(400).json({
        status: 'error',
        message: `Cannot record exit: Leave pass is not fully approved (Current: ${app.status}).`,
      });
    }

    // Invariant: Expired tokens cannot be used to exit campus
    if (app.tokenExpiresAt && new Date() > new Date(app.tokenExpiresAt)) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot record exit: Leave pass has expired.',
      });
    }

    const now = new Date();

    // Atomic conditional update ensuring pass is APPROVED and exit has not been logged concurrently
    const updated = await LeaveApplication.findOneAndUpdate(
      {
        _id: app._id,
        status: LEAVE_STATUSES.APPROVED,
        exitRecordedAt: null,
      },
      {
        $set: {
          status: LEAVE_STATUSES.EXIT_RECORDED,
          exitRecordedAt: now,
          exitGate: gate,
          exitSecurityGuard: req.user.name,
        },
        $push: {
          history: {
            stage: 'Exit Recorded',
            timestamp: now,
            note: `Campus exit verified and recorded at ${gate} by ${req.user.name}`,
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        status: 'error',
        message: 'Conflict: Exit has already been recorded or pass state has changed concurrently.',
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/leaves/:id/record-return
 * Security terminal logs student return to campus and marks cycle Completed.
 * Uses atomic conditional update to prevent double-return logging.
 */
export const recordReturn = async (req, res, next) => {
  try {
    const { gate = 'Gate #1 (Main)', remarks = '' } = req.body || {};
    const app = await findApplication(req.params.id);

    if (!app) {
      return res.status(404).json({
        status: 'error',
        message: `Application ${req.params.id} not found.`,
      });
    }

    if (app.status === LEAVE_STATUSES.COMPLETED || app.returnRecordedAt) {
      return res.status(400).json({
        status: 'error',
        message: `Return has already been recorded for ${app.studentName}.`,
      });
    }

    if (app.status !== LEAVE_STATUSES.EXIT_RECORDED && !app.exitRecordedAt) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot record return: Student has not logged an exit from campus yet.',
      });
    }

    const now = new Date();

    // Atomic conditional update ensuring student has exited and has not already returned
    const updated = await LeaveApplication.findOneAndUpdate(
      {
        _id: app._id,
        status: LEAVE_STATUSES.EXIT_RECORDED,
        returnRecordedAt: null,
      },
      {
        $set: {
          status: LEAVE_STATUSES.COMPLETED,
          returnRecordedAt: now,
          returnGate: gate,
          returnSecurityGuard: req.user.name,
          returnRemarks: remarks || 'Returned safe on time',
        },
        $push: {
          history: {
            $each: [
              {
                stage: 'Return Recorded',
                timestamp: now,
                note: `Return verified at ${gate} by ${req.user.name}. ${remarks}`.trim(),
              },
              {
                stage: 'Completed',
                timestamp: now,
                note: 'Leave cycle successfully completed.',
              },
            ],
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        status: 'error',
        message: 'Conflict: Return has already been recorded or student has not exited.',
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};
