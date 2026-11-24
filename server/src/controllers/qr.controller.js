import crypto from 'crypto';
import mongoose from 'mongoose';

// Test‑only injection point for simulating failures inside the transaction.
// When set to a function, it will be invoked after the LeaveApplication update
// (the point where a rollback test needs to trigger) and before any further
// DB writes. Production code never sets this, and the check below ensures it
// runs only in the test environment.
export let __injectFailure = null;

import { validateToken as validateQrToken } from '../services/qrPass.service.js';
import LeaveApplication, { LEAVE_STATUSES } from '../models/LeaveApplication.js';
import QrPass from '../models/QrPass.js';


/**
 * Helper: basic Base64URL validation (no padding, characters A-Z a-z 0-9 _ -)
 */
const isBase64Url = (str) => typeof str === 'string' && /^[A-Za-z0-9_-]{43}$/.test(str);

/**
 * POST /api/qr/scan – security guard scans a QR pass.
 * Body: { token: <base64url>, gate: <string> }
 */
export const scanQrPass = async (req, res, next) => {
  try {
    const { token, gate } = req.body || {};

    // ------------ Input validation ------------
    if (!token) {
      return res.status(400).json({ status: 'error', message: 'QR token is required.' });
    }
    if (!isBase64Url(token) || token.length !== 43) {
      return res.status(400).json({ status: 'error', message: 'Invalid QR token format.' });
    }
    if (!gate || typeof gate !== 'string' || !gate.trim()) {
      return res.status(400).json({ status: 'error', message: 'Gate identifier is required.' });
    }
    const trimmedGate = gate.trim();
    if (trimmedGate.length > 64) {
      return res.status(400).json({ status: 'error', message: 'Gate identifier is too long.' });
    }

    // ------------ Token validation (pass existence, revocation, expiry) ------------
    let leaveApp;
    try {
      // validateToken will throw on unknown/expired/revoked token
      leaveApp = await validateQrToken(token);
    } catch (e) {
      return res.status(400).json({ status: 'error', message: e.message });
    }

    // Ensure the authenticated guard is present (authenticate middleware guarantees req.user)
    const guardId = req.user._id;

    // ------------ Transaction for exit/return recording ------------
    const executeScan = async (session = null) => {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const passQuery = QrPass.findOne({
        tokenHash,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).populate('application');
      if (session) passQuery.session(session);
      const pass = await passQuery;
      if (!pass) {
        const err = new Error('Invalid or expired QR token');
        err.statusCode = 400;
        throw err;
      }

      const appQuery = LeaveApplication.findById(pass.application._id);
      if (session) appQuery.session(session);
      const app = await appQuery;
      if (!app) {
        const err = new Error('Linked leave application not found');
        err.statusCode = 404;
        throw err;
      }
      if (String(app.student) !== String(pass.student)) {
        const err = new Error('QR token does not belong to the claimed student');
        err.statusCode = 403;
        throw err;
      }
      if (
        [LEAVE_STATUSES.REJECTED, LEAVE_STATUSES.CANCELLED, LEAVE_STATUSES.COMPLETED].includes(
          app.status
        )
      ) {
        const err = new Error('Leave application is not eligible for scanning');
        err.statusCode = 400;
        throw err;
      }

      const now = new Date();
      let action = null;
      let update = {};
      const historyEntry = {
        stage: '',
        timestamp: now,
        note: `Scanned at gate ${trimmedGate}`,
      };

      if (!app.exitRecordedAt) {
        action = 'EXIT_RECORDED';
        update = {
          exitRecordedAt: now,
          exitGate: trimmedGate,
          exitSecurityGuard: guardId,
          status: LEAVE_STATUSES.EXIT_RECORDED,
        };
        historyEntry.stage = 'Exit Recorded';
      } else if (!app.returnRecordedAt) {
        action = 'RETURN_RECORDED';
        update = {
          returnRecordedAt: now,
          returnGate: trimmedGate,
          returnSecurityGuard: guardId,
          status: LEAVE_STATUSES.RETURNED,
        };
        historyEntry.stage = 'Return Recorded';
      } else {
        const err = new Error('QR token has already been used for return');
        err.statusCode = 400;
        throw err;
      }

      const conditionalFilter = { _id: app._id };
      if (action === 'EXIT_RECORDED') {
        conditionalFilter.exitRecordedAt = null;
      } else {
        conditionalFilter.returnRecordedAt = null;
      }

      const result = await LeaveApplication.updateOne(
        conditionalFilter,
        {
          $set: update,
          $push: { history: historyEntry },
        },
        session ? { session } : {}
      );
      if (result.modifiedCount === 0) {
        const err = new Error('Concurrent scan conflict – another guard already recorded this movement');
        err.statusCode = 409;
        throw err;
      }

      if (process.env.NODE_ENV === 'test' && typeof __injectFailure === 'function') {
        await __injectFailure();
      }
      if (action === 'RETURN_RECORDED') {
        await QrPass.updateOne(
          { _id: pass._id },
          { $set: { revokedAt: now } },
          session ? { session } : {}
        );
      }

      return {
        success: true,
        action,
        message:
          action === 'EXIT_RECORDED'
            ? 'Student exit recorded successfully'
            : 'Student return recorded successfully',
        application: {
          id: app.applicationId,
          studentName: app.studentName,
          studentId: app.studentId,
          status: update.status,
          gate: trimmedGate,
          recordedAt: now.toISOString(),
        },
      };
    };

    let responsePayload;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        responsePayload = await executeScan(session);
      });
    } catch (txErr) {
      const isStandaloneTxError =
        txErr?.code === 20 ||
        (typeof txErr?.message === 'string' &&
          txErr.message.includes('Transaction numbers are only allowed'));
      if (isStandaloneTxError) {
        responsePayload = await executeScan(null);
      } else {
        throw txErr;
      }
    } finally {
      await session.endSession();
    }

    return res.status(200).json(responsePayload);
  } catch (err) {
    // Ensure any unexpected error is passed to the global error handler
    next(err);
  }
};

