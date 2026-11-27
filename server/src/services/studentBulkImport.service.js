import crypto from 'crypto';
import User from '../models/User.js';
import StudentImportBatch from '../models/StudentImportBatch.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[6-9]\d{9}$/;

function normalizePhone(val = '') {
  const digits = String(val).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits;
}

/**
 * Validate extracted/edited student records against schema rules and existing MongoDB users.
 * Never mutates the database.
 */
export async function validateStudentRecords(records = [], { hostelName = '', academicYear = '' } = {}) {
  const normalized = records.map((rec, idx) => ({
    rowNumber: rec.rowNumber ?? idx + 1,
    name: String(rec.name || '').trim(),
    studentId: String(rec.studentId || rec.rollNumber || '').trim().toUpperCase(),
    email: String(rec.email || '').trim().toLowerCase(),
    mobile: normalizePhone(rec.mobile || rec.phone || ''),
    hostel: String(rec.hostel || hostelName || '').trim() || hostelName,
    room: String(rec.room || rec.roomNo || '').trim(),
    parentName: String(rec.parentName || '').trim(),
    parentPhone: normalizePhone(rec.parentPhone || ''),
    parentEmail: String(rec.parentEmail || '').trim().toLowerCase(),
    academicYear: String(rec.academicYear || academicYear || '').trim() || academicYear,
  }));

  const rollNumbers = normalized.map((r) => r.studentId).filter(Boolean);
  const emails = normalized.map((r) => r.email).filter(Boolean);

  const existingUsers = await User.find({
    $or: [
      ...(rollNumbers.length ? [{ rollNumber: { $in: rollNumbers } }] : []),
      ...(emails.length ? [{ email: { $in: emails } }] : []),
    ],
  }).select('email rollNumber');

  const existingEmailSet = new Set(existingUsers.map((u) => u.email?.toLowerCase()));
  const existingRollSet = new Set(existingUsers.map((u) => u.rollNumber?.toUpperCase()));

  const seenRoll = new Set();
  const seenEmail = new Set();

  const validated = normalized.map((rec) => {
    const errors = [];
    let duplicateReason = null;

    if (!rec.name || rec.name.length < 2) errors.push('Full Name is required (min 2 chars)');
    if (!rec.studentId) errors.push('Student ID / Roll Number is required');
    if (!rec.email || !EMAIL_REGEX.test(rec.email)) errors.push('Valid College Email is required');
    if (!rec.mobile || !PHONE_REGEX.test(rec.mobile)) errors.push('Valid 10-digit Mobile Number is required');
    if (!rec.hostel) errors.push('Hostel is required');
    if (!rec.room) errors.push('Room Number is required');
    if (!rec.parentName) errors.push('Parent / Guardian Name is required');
    if (!rec.parentPhone || !PHONE_REGEX.test(rec.parentPhone)) errors.push('Valid 10-digit Guardian Contact is required');
    if (rec.parentEmail && !EMAIL_REGEX.test(rec.parentEmail)) errors.push('Guardian Email is invalid');

    // Duplicate checks (DB first, then intra-batch)
    if (rec.studentId && existingRollSet.has(rec.studentId)) {
      duplicateReason = `Student ID ${rec.studentId} is already registered in MongoDB`;
    } else if (rec.email && existingEmailSet.has(rec.email)) {
      duplicateReason = `Email ${rec.email} is already registered in MongoDB`;
    } else if (rec.studentId && seenRoll.has(rec.studentId)) {
      duplicateReason = `Duplicate Student ID ${rec.studentId} within uploaded PDF`;
    } else if (rec.email && seenEmail.has(rec.email)) {
      duplicateReason = `Duplicate Email ${rec.email} within uploaded PDF`;
    }

    if (rec.studentId) seenRoll.add(rec.studentId);
    if (rec.email) seenEmail.add(rec.email);

    let validationStatus = 'valid';
    if (duplicateReason) {
      validationStatus = 'duplicate';
    } else if (errors.length > 0) {
      validationStatus = 'invalid';
    }

    return {
      ...rec,
      errors,
      duplicateReason,
      validationStatus,
    };
  });

  const validCount = validated.filter((r) => r.validationStatus === 'valid').length;
  const invalidCount = validated.filter((r) => r.validationStatus === 'invalid').length;
  const duplicateCount = validated.filter((r) => r.validationStatus === 'duplicate').length;

  return {
    totalExtracted: validated.length,
    validCount,
    invalidCount,
    duplicateCount,
    records: validated,
  };
}

/**
 * Import confirmed valid student records into MongoDB and record an audit batch.
 */
export async function importStudentBatch({
  records = [],
  hostelId,
  hostelName,
  academicYear,
  originalFilename = 'student-roster.pdf',
  adminUser,
  idempotencyKey,
}) {
  if (idempotencyKey) {
    const existingBatch = await StudentImportBatch.findOne({ idempotencyKey });
    if (existingBatch) {
      return {
        alreadyProcessed: true,
        batch: existingBatch,
        importedCount: existingBatch.importedCount,
        duplicateCount: existingBatch.duplicateCount,
        failedCount: existingBatch.failedCount,
        errors: existingBatch.errors,
      };
    }
  }

  // Re-validate every record on the backend
  const validation = await validateStudentRecords(records, { hostelName, academicYear });

  const defaultInitialPassword = process.env.DEFAULT_STUDENT_PASSWORD || 'Student@2026!';
  const passwordHash = await User.hashPassword(defaultInitialPassword);

  const imported = [];
  const skippedDuplicates = [];
  const failed = [];

  for (const rec of validation.records) {
    if (rec.validationStatus === 'duplicate') {
      skippedDuplicates.push({
        rowNumber: rec.rowNumber,
        studentId: rec.studentId,
        email: rec.email,
        name: rec.name,
        reason: rec.duplicateReason,
      });
      continue;
    }

    if (rec.validationStatus === 'invalid') {
      failed.push({
        rowNumber: rec.rowNumber,
        studentId: rec.studentId,
        email: rec.email,
        name: rec.name,
        reason: rec.errors.join('; '),
      });
      continue;
    }

    try {
      // Strictly enforce role='student' and selected hostel/academicYear server-side
      const student = await User.create({
        name: rec.name,
        email: rec.email,
        passwordHash,
        role: 'student',
        isActive: true,
        rollNumber: rec.studentId,
        hostel: hostelName,
        roomNo: rec.room,
        phone: rec.mobile,
        academicYear,
        parentName: rec.parentName,
        parentPhone: rec.parentPhone,
      });

      // Link or provision parent account if guardian email is provided
      if (rec.parentEmail) {
        let parentDoc = await User.findOne({ email: rec.parentEmail });
        if (parentDoc && parentDoc.role === 'parent') {
          parentDoc.parentStudentIds = [...(parentDoc.parentStudentIds || []), student._id];
          await parentDoc.save();
        } else if (!parentDoc) {
          await User.create({
            name: rec.parentName,
            email: rec.parentEmail,
            passwordHash,
            role: 'parent',
            isActive: true,
            relationship: 'Guardian',
            phone: rec.parentPhone,
            parentStudentIds: [student._id],
          });
        }
      }

      imported.push(student.toSafeObject());
    } catch (err) {
      if (err?.code === 11000) {
        skippedDuplicates.push({
          rowNumber: rec.rowNumber,
          studentId: rec.studentId,
          email: rec.email,
          name: rec.name,
          reason: 'Duplicate student email or roll number conflict during insert',
        });
      } else {
        failed.push({
          rowNumber: rec.rowNumber,
          studentId: rec.studentId,
          email: rec.email,
          name: rec.name,
          reason: err.message || 'Database insert failed',
        });
      }
    }
  }

  const batchId = `IMP-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const allErrors = [...skippedDuplicates, ...failed];

  const batch = await StudentImportBatch.create({
    batchId,
    ...(idempotencyKey ? { idempotencyKey } : {}),
    adminId: adminUser._id,
    adminName: adminUser.name,
    hostelId: String(hostelId || hostelName),
    hostelName,
    academicYear,
    originalFilename,
    totalExtracted: validation.totalExtracted,
    importedCount: imported.length,
    duplicateCount: skippedDuplicates.length,
    failedCount: failed.length,
    errors: allErrors,
  });

  return {
    alreadyProcessed: false,
    batch,
    importedCount: imported.length,
    duplicateCount: skippedDuplicates.length,
    failedCount: failed.length,
    imported,
    skippedDuplicates,
    failed,
    errors: allErrors,
  };
}
