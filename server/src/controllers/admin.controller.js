import User from '../models/User.js';
import Hostel from '../models/Hostel.js';
import QrPass from '../models/QrPass.js';
import StudentImportBatch from '../models/StudentImportBatch.js';
import LeaveApplication, { LEAVE_STATUSES } from '../models/LeaveApplication.js';
import { parseStudentRosterPdf } from '../services/pdfStudentParser.service.js';
import {
  validateStudentRecords,
  importStudentBatch,
} from '../services/studentBulkImport.service.js';

/**
 * GET /api/admin/dashboard-stats
 * Aggregates real-time system counts directly from MongoDB.
 */
export const getDashboardStats = async (_req, res, next) => {
  try {
    const [userCounts, inactiveStudentCount, graduatedStudentCount, leaveCounts] = await Promise.all([
      User.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),
      User.countDocuments({ role: 'student', isActive: false }),
      User.countDocuments({
        role: 'student',
        isActive: false,
        deactivationReason: 'Graduated / Passed Out',
      }),
      LeaveApplication.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const roleMap = Object.fromEntries(userCounts.map((item) => [item._id, item.count]));
    const statusMap = Object.fromEntries(leaveCounts.map((item) => [item._id, item.count]));

    const totalStudents = roleMap.student || 0;
    const totalWardens = (roleMap.warden || 0) + (roleMap.head_warden || 0);
    const securityGuards = roleMap.security || 0;

    const activeLeaves =
      (statusMap[LEAVE_STATUSES.APPROVED] || 0) +
      (statusMap[LEAVE_STATUSES.EXIT_RECORDED] || 0);

    const pendingApplications =
      (statusMap[LEAVE_STATUSES.PENDING_PARENT] || 0) +
      (statusMap[LEAVE_STATUSES.PARENT_VERIFIED] || 0) +
      (statusMap[LEAVE_STATUSES.PENDING_WARDEN] || 0) +
      (statusMap[LEAVE_STATUSES.PENDING_HEAD_WARDEN] || 0);

    const completedLeaves =
      (statusMap[LEAVE_STATUSES.RETURNED] || 0) +
      (statusMap[LEAVE_STATUSES.COMPLETED] || 0);

    return res.status(200).json({
      success: true,
      data: {
        totalStudents,
        inactiveStudents: inactiveStudentCount,
        graduatedStudents: graduatedStudentCount,
        totalWardens,
        securityGuards,
        activeLeaves,
        pendingApplications,
        completedLeaves,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin/hostels
 * Returns available hostels from MongoDB Hostel collection.
 */
export const getHostels = async (_req, res, next) => {
  try {
    const hostels = await Hostel.ensureDefaultHostels();
    return res.status(200).json({ success: true, data: hostels });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin/users?role=student
 * Lists users from MongoDB, formatted safely for directory tables.
 */
export const getUsers = async (req, res, next) => {
  try {
    const { role, includeInactive } = req.query;
    const filter = role && role !== 'All' ? { role } : {};
    if (includeInactive !== 'true') {
      filter.isActive = true;
    }
    const users = await User.find(filter).sort({ createdAt: -1 });
    const data = users.map((u) => {
      const safe = u.toSafeObject();
      safe.status = safe.isActive ? 'Active' : 'Inactive';
      return safe;
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const ACADEMIC_YEAR_REGEX = /^\d{4}-\d{2}$/;

/**
 * POST /api/admin/users
 * Individual student/staff registration in MongoDB.
 */
export const createUser = async (req, res, next) => {
  try {
    const {
      name,
      email,
      role = 'student',
      studentId,
      rollNumber,
      mobile,
      phone,
      hostel,
      room,
      roomNo,
      department,
      semester,
      academicYear,
      parentName,
      parentPhone,
      password,
    } = req.body || {};

    if (!name || !email) {
      return res.status(400).json({ status: 'error', message: 'Name and email are required.' });
    }

    const cleanAcademicYear = academicYear ? String(academicYear).trim() : '';
    if (role === 'student') {
      if (!cleanAcademicYear || !ACADEMIC_YEAR_REGEX.test(cleanAcademicYear)) {
        return res.status(400).json({
          status: 'error',
          message: 'Valid Academic Year (e.g., 2026-27) is required for student registration.',
        });
      }
    } else if (cleanAcademicYear && !ACADEMIC_YEAR_REGEX.test(cleanAcademicYear)) {
      return res.status(400).json({
        status: 'error',
        message: 'Academic Year must be in YYYY-YY format (e.g., 2026-27).',
      });
    }

    const passwordHash = await User.hashPassword(password || 'Student@2026!');
    const created = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role,
      isActive: true,
      rollNumber: (rollNumber || studentId || '').trim().toUpperCase() || undefined,
      phone: (phone || mobile || '').trim() || undefined,
      hostel: hostel?.trim() || undefined,
      roomNo: (roomNo || room || '').trim() || undefined,
      department: department?.trim() || undefined,
      semester: semester ? Number(semester) : undefined,
      academicYear: cleanAcademicYear || undefined,
      parentName: parentName?.trim() || undefined,
      parentPhone: parentPhone?.trim() || undefined,
    });

    const safe = created.toSafeObject();
    safe.status = safe.isActive ? 'Active' : 'Inactive';
    return res.status(201).json({ success: true, data: safe });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/admin/users/:id
 * Update user details in MongoDB.
 */
export const updateUser = async (req, res, next) => {
  try {
    const {
      name,
      email,
      mobile,
      phone,
      hostel,
      room,
      roomNo,
      department,
      semester,
      academicYear,
      parentName,
      parentPhone,
    } = req.body || {};

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ status: 'error', message: 'User not found.' });
    }

    if (academicYear !== undefined) {
      const cleanAcademicYear = String(academicYear).trim();
      if (user.role === 'student' && !ACADEMIC_YEAR_REGEX.test(cleanAcademicYear)) {
        return res.status(400).json({
          status: 'error',
          message: 'Valid Academic Year (e.g., 2026-27) is required.',
        });
      }
      user.academicYear = cleanAcademicYear || undefined;
    }

    if (name !== undefined) user.name = name.trim();
    if (email !== undefined) user.email = email.trim().toLowerCase();
    if (phone !== undefined || mobile !== undefined) user.phone = (phone ?? mobile).trim();
    if (hostel !== undefined) user.hostel = hostel.trim();
    if (roomNo !== undefined || room !== undefined) user.roomNo = (roomNo ?? room).trim();
    if (department !== undefined) user.department = department.trim();
    if (semester !== undefined) user.semester = Number(semester);
    if (parentName !== undefined) user.parentName = parentName.trim();
    if (parentPhone !== undefined) user.parentPhone = parentPhone.trim();

    await user.save();
    const safe = user.toSafeObject();
    safe.status = safe.isActive ? 'Active' : 'Inactive';
    return res.status(200).json({ success: true, data: safe });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/admin/users/:id/toggle-status
 * Toggle user isActive status in MongoDB.
 */
export const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ status: 'error', message: 'User not found.' });
    }
    user.isActive = !user.isActive;
    await user.save();
    const safe = user.toSafeObject();
    safe.status = safe.isActive ? 'Active' : 'Inactive';
    return res.status(200).json({ success: true, data: safe });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/students/bulk-import/parse
 * Parses an uploaded PDF in memory (never written to disk) and validates extracted rows.
 */
export const parseBulkStudentPdf = async (req, res, next) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ status: 'error', message: 'Please upload a valid PDF file.' });
    }

    // Verify PDF magic header (%PDF-)
    const header = req.file.buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid PDF structure. Please upload a valid PDF document.',
      });
    }

    const { hostelId, academicYear } = req.body || {};
    if (!hostelId || !academicYear) {
      return res.status(400).json({
        status: 'error',
        message: 'Hostel and Academic Year must be selected before uploading.',
      });
    }

    const hostelDoc = await Hostel.findById(hostelId).catch(() => null)
      || await Hostel.findOne({ code: String(hostelId).toUpperCase() });
    if (!hostelDoc) {
      return res.status(404).json({ status: 'error', message: 'Selected hostel was not found.' });
    }

    const parsed = await parseStudentRosterPdf(req.file.buffer, {
      hostelName: hostelDoc.name,
      academicYear: String(academicYear).trim(),
    });

    const validation = await validateStudentRecords(parsed.records, {
      hostelName: hostelDoc.name,
      academicYear: String(academicYear).trim(),
    });

    return res.status(200).json({
      success: true,
      data: {
        filename: req.file.originalname,
        fileSize: req.file.size,
        numPages: parsed.numPages,
        hostelId: hostelDoc._id.toString(),
        hostelName: hostelDoc.name,
        academicYear: String(academicYear).trim(),
        ...validation,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/students/bulk-import/validate
 * Re-validates edited preview records against MongoDB without saving.
 */
export const validateBulkStudents = async (req, res, next) => {
  try {
    const { records, hostelId, academicYear } = req.body || {};
    if (!Array.isArray(records)) {
      return res.status(400).json({ status: 'error', message: 'records array is required.' });
    }

    const hostelDoc = hostelId
      ? (await Hostel.findById(hostelId).catch(() => null)) ||
        (await Hostel.findOne({ code: String(hostelId).toUpperCase() }))
      : null;

    const validation = await validateStudentRecords(records, {
      hostelName: hostelDoc?.name || '',
      academicYear: String(academicYear || '').trim(),
    });

    return res.status(200).json({ success: true, data: validation });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/students/bulk-import/confirm
 * Imports validated student records into MongoDB and stores batch history.
 */
export const confirmBulkStudentImport = async (req, res, next) => {
  try {
    const {
      records,
      hostelId,
      academicYear,
      originalFilename,
      idempotencyKey,
    } = req.body || {};

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ status: 'error', message: 'No student records provided for import.' });
    }
    if (!hostelId || !academicYear) {
      return res.status(400).json({ status: 'error', message: 'Hostel and Academic Year are required.' });
    }

    const hostelDoc = (await Hostel.findById(hostelId).catch(() => null))
      || (await Hostel.findOne({ code: String(hostelId).toUpperCase() }));
    if (!hostelDoc) {
      return res.status(404).json({ status: 'error', message: 'Selected hostel was not found.' });
    }

    const result = await importStudentBatch({
      records,
      hostelId: hostelDoc._id.toString(),
      hostelName: hostelDoc.name,
      academicYear: String(academicYear).trim(),
      originalFilename: String(originalFilename || 'student-roster.pdf').trim(),
      adminUser: req.user,
      idempotencyKey,
    });

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin/students/bulk-import/history
 * Returns previous bulk import batches.
 */
export const getImportHistory = async (_req, res, next) => {
  try {
    const batches = await StudentImportBatch.find()
      .sort({ createdAt: -1 })
      .limit(25);
    return res.status(200).json({ success: true, data: batches });
  } catch (error) {
    next(error);
  }
};

const ALLOWED_DEACTIVATION_REASONS = [
  'Graduated / Passed Out',
  'Hostel Vacated',
  'Transferred to Another Institution',
  'Discontinued Studies',
  'Suspended',
  'Deleted by Administrator',
  'Other',
];

async function performStudentDeactivation(studentDoc, { reason, remarks = '', adminUser }) {
  const now = new Date();
  studentDoc.previousHostel = studentDoc.hostel || studentDoc.previousHostel || '';
  studentDoc.previousRoom = studentDoc.roomNo || studentDoc.previousRoom || '';
  studentDoc.isActive = false;
  studentDoc.deactivationReason = reason;
  studentDoc.deactivationRemarks = String(remarks || '').trim();
  studentDoc.deactivatedAt = now;
  studentDoc.deactivatedBy = adminUser._id;
  studentDoc.deactivatedByName = adminUser.name;
  studentDoc.accountAuditHistory.push({
    action: 'Deactivated',
    reason,
    remarks: studentDoc.deactivationRemarks,
    performedBy: adminUser._id,
    performedByName: adminUser.name,
    timestamp: now,
  });

  await studentDoc.save();

  // Revoke any active QR passes for this student while preserving all historical records
  await QrPass.updateMany(
    { student: studentDoc._id, revokedAt: null },
    { $set: { revokedAt: now } }
  );

  const safe = studentDoc.toSafeObject();
  safe.status = 'Inactive';
  return safe;
}

/**
 * DELETE /api/admin/students/:id
 * Safe soft deletion: deactivates account, revokes active QR passes, preserves all historical records.
 */
export const deleteStudent = async (req, res, next) => {
  try {
    const { reason = 'Deleted by Administrator', remarks = '' } = req.body || {};
    const resolvedReason = ALLOWED_DEACTIVATION_REASONS.includes(reason)
      ? reason
      : 'Deleted by Administrator';

    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ status: 'error', message: 'Student record not found.' });
    }
    if (!student.isActive) {
      return res.status(400).json({ status: 'error', message: 'Student has already been deleted.' });
    }

    const safe = await performStudentDeactivation(student, {
      reason: resolvedReason,
      remarks: remarks || 'Deleted via Admin Student Directory',
      adminUser: req.user,
    });
    return res.status(200).json({ success: true, data: safe });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/students/bulk-delete
 * Safe bulk soft deletion of multiple students.
 */
export const bulkDeleteStudents = async (req, res, next) => {
  try {
    const {
      studentIds,
      reason = 'Deleted by Administrator',
      remarks = '',
      confirmed,
    } = req.body || {};
    if (!confirmed) {
      return res.status(400).json({
        status: 'error',
        message: 'Explicit confirmation is required for bulk deletion.',
      });
    }
    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Select at least one student to delete.',
      });
    }

    const resolvedReason = ALLOWED_DEACTIVATION_REASONS.includes(reason)
      ? reason
      : 'Deleted by Administrator';

    const succeeded = [];
    const failed = [];

    for (const id of studentIds) {
      try {
        const student = await User.findById(id);
        if (!student || student.role !== 'student') {
          failed.push({ id, reason: 'Student not found' });
          continue;
        }
        if (!student.isActive) {
          failed.push({ id, studentId: student.rollNumber, name: student.name, reason: 'Already deleted' });
          continue;
        }
        const updated = await performStudentDeactivation(student, {
          reason: resolvedReason,
          remarks: remarks || 'Bulk deleted via Admin Student Directory',
          adminUser: req.user,
        });
        succeeded.push(updated);
      } catch (err) {
        failed.push({ id, reason: err.message || 'Deletion failed' });
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        successCount: succeeded.length,
        failedCount: failed.length,
        succeeded,
        failed,
      },
    });
  } catch (error) {
    next(error);
  }
};
export const deactivateStudent = async (req, res, next) => {
  try {
    const { reason, remarks = '' } = req.body || {};
    if (!reason || !ALLOWED_DEACTIVATION_REASONS.includes(reason)) {
      return res.status(400).json({
        status: 'error',
        message: 'A valid deactivation reason is required.',
      });
    }

    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ status: 'error', message: 'Student record not found.' });
    }
    if (!student.isActive) {
      return res.status(400).json({ status: 'error', message: 'Student is already inactive.' });
    }

    const safe = await performStudentDeactivation(student, {
      reason,
      remarks,
      adminUser: req.user,
    });
    return res.status(200).json({ success: true, data: safe });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/students/:id/reactivate
 * Restores student access only after verifying new/confirmed hostel and room assignment.
 */
export const reactivateStudent = async (req, res, next) => {
  try {
    const { hostel, room, remarks = '' } = req.body || {};
    if (!hostel || !String(hostel).trim() || !room || !String(room).trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Confirmed hostel and room assignment are required before reactivation.',
      });
    }

    const hostelDoc = await Hostel.findOne({ name: String(hostel).trim() });
    if (!hostelDoc) {
      return res.status(400).json({
        status: 'error',
        message: 'Selected hostel is not a valid active facility.',
      });
    }

    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ status: 'error', message: 'Student record not found.' });
    }
    if (student.isActive) {
      return res.status(400).json({ status: 'error', message: 'Student account is already active.' });
    }

    const now = new Date();
    student.isActive = true;
    student.hostel = hostelDoc.name;
    student.roomNo = String(room).trim();
    student.deactivationReason = null;
    student.deactivationRemarks = '';
    student.reactivatedAt = now;
    student.reactivatedByName = req.user.name;
    student.accountAuditHistory.push({
      action: 'Reactivated',
      reason: `Assigned to ${hostelDoc.name} (${student.roomNo})`,
      remarks: String(remarks || '').trim(),
      performedBy: req.user._id,
      performedByName: req.user.name,
      timestamp: now,
    });

    await student.save();
    const safe = student.toSafeObject();
    safe.status = 'Active';
    return res.status(200).json({ success: true, data: safe });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/students/bulk-deactivate
 */
export const bulkDeactivateStudents = async (req, res, next) => {
  try {
    const { studentIds, reason, remarks = '', confirmed } = req.body || {};
    if (!confirmed) {
      return res.status(400).json({
        status: 'error',
        message: 'Explicit confirmation is required for bulk deactivation.',
      });
    }
    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Select at least one student to deactivate.',
      });
    }
    if (!reason || !ALLOWED_DEACTIVATION_REASONS.includes(reason)) {
      return res.status(400).json({
        status: 'error',
        message: 'A valid deactivation reason is required.',
      });
    }

    const succeeded = [];
    const failed = [];

    for (const id of studentIds) {
      try {
        const student = await User.findById(id);
        if (!student || student.role !== 'student') {
          failed.push({ id, reason: 'Student not found' });
          continue;
        }
        if (!student.isActive) {
          failed.push({ id, studentId: student.rollNumber, name: student.name, reason: 'Already inactive' });
          continue;
        }
        const updated = await performStudentDeactivation(student, {
          reason,
          remarks,
          adminUser: req.user,
        });
        succeeded.push(updated);
      } catch (err) {
        failed.push({ id, reason: err.message || 'Deactivation failed' });
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        successCount: succeeded.length,
        failedCount: failed.length,
        succeeded,
        failed,
      },
    });
  } catch (error) {
    next(error);
  }
};
