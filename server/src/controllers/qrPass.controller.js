import mongoose from 'mongoose';
import QrPass from '../models/QrPass.js';
import LeaveApplication from '../models/LeaveApplication.js';
import { decryptToken } from '../services/qrPass.service.js';

/**
 * GET /api/leaves/:id/qr-pass
 * Returns the plaintext QR token for the authenticated student.
 */
export async function getStudentQrPass(req, res) {
  try {
    const user = req.user; // populated by auth middleware
    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthenticated' });
    }
    if (user.role !== 'student') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const applicationId = req.params.id?.trim();
    // Verify the application belongs to the student and is approved/active
    const application = mongoose.Types.ObjectId.isValid(applicationId)
      ? await LeaveApplication.findOne({
          $or: [{ _id: applicationId }, { applicationId: applicationId.toUpperCase() }],
        })
      : await LeaveApplication.findOne({ applicationId: applicationId?.toUpperCase() });
    if (!application) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }
    if (application.student.toString() !== user._id.toString()) {
      // Do not expose existence of another student's pass
      return res.status(404).json({ success: false, message: 'Not found' });
    }
    if (!['Approved', 'Exit Recorded'].includes(application.status)) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }

    // Find active, unexpired pass
    const now = new Date();
    const pass = await QrPass.findOne({
      application: application._id,
      revokedAt: null,
      expiresAt: { $gt: now },
    });
    if (!pass) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }
    if (pass.student.toString() !== user._id.toString()) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }

    // Decrypt token after all checks passed
    if (!pass.encryptedToken || !pass.iv || !pass.authTag) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }
    const token = decryptToken({
      encryptedToken: pass.encryptedToken,
      iv: pass.iv,
      authTag: pass.authTag,
    });

    return res.json({
      success: true,
      data: {
        token,
        expiresAt: pass.expiresAt,
        applicationId: application._id.toString(),
      },
    });
  } catch (err) {
    console.error('Error in getStudentQrPass:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

