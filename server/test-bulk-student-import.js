import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import http from 'node:http';
import app from './src/app.js';
import User from './src/models/User.js';
import Hostel from './src/models/Hostel.js';
import StudentImportBatch from './src/models/StudentImportBatch.js';
import { signToken } from './src/config/jwt.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_iiitu_leavepass_super_secure_random_key_min_32';
process.env.JWT_EXPIRES_IN = '1d';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/bulk_student_import_test';

/**
 * Build a minimal valid multi-page PDF buffer containing text lines on each page.
 */
function buildMultiPagePdf(pagesTextLines) {
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(''); // 1
  const pagesId = addObj(''); // 2
  const fontId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); // 3

  const pageIds = [];
  for (const lines of pagesTextLines) {
    const streamCommands = lines
      .map((line, idx) => {
        const escaped = line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
        const y = 750 - idx * 20;
        return `BT /F1 10 Tf 40 ${y} Td (${escaped}) Tj ET`;
      })
      .join('\n');
    const contentId = addObj(
      `<< /Length ${Buffer.byteLength(streamCommands, 'utf8')} >>\nstream\n${streamCommands}\nendstream`
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

async function run() {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();

  const passwordHash = await User.hashPassword('TestPass@2026!');
  const admin = await User.create({
    name: 'Dr. Prince Sharma',
    email: 'admin.bulk@college.edu',
    passwordHash,
    role: 'admin',
    isActive: true,
  });
  const studentExisting = await User.create({
    name: 'Existing Student',
    email: 'existing@iiitu.ac.in',
    passwordHash,
    role: 'student',
    rollNumber: '24BCS001',
    hostel: 'Aryabhata Boys Hostel',
    roomNo: 'A-100',
    phone: '9876543210',
    isActive: true,
  });

  const adminToken = signToken(admin);
  const studentToken = signToken(studentExisting);
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Unauthorized role blocked (403)
    const unauthRes = await fetch(`${baseUrl}/api/admin/hostels`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(unauthRes.status, 403);
    console.log('✓ PASS: Unauthorized role blocked with 403 Forbidden');

    // 2. Hostels loaded from MongoDB
    const hostelsRes = await fetch(`${baseUrl}/api/admin/hostels`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(hostelsRes.status, 200);
    const hostelsJson = await hostelsRes.json();
    assert.ok(hostelsJson.data.length >= 4);
    const targetHostel = hostelsJson.data.find((h) => h.code === 'ABH') || hostelsJson.data[0];
    console.log(`✓ PASS: Loaded ${hostelsJson.data.length} hostels from MongoDB`);

    // 3. Build 2-page PDF with valid, invalid, DB-duplicate, and intra-PDF duplicate records
    const pdfBuffer = buildMultiPagePdf([
      [
        'Name: Rohan Verma',
        'Student ID: 24BCS101',
        'Email: rohan.v@iiitu.ac.in',
        'Mobile: 9811112222',
        'Room: B-201',
        'Parent Name: Mahesh Verma',
        'Guardian Contact: 9811113333',
        'Parent Email: mahesh.verma@parent.iiitu.ac.in',
        '---',
        'Name: Existing Student',
        'Student ID: 24BCS001',
        'Email: existing@iiitu.ac.in',
        'Mobile: 9876543210',
        'Room: A-100',
        'Parent Name: Old Parent',
        'Guardian Contact: 9876543211',
      ],
      [
        'Name: Kabir Mehta',
        'Student ID: 24BCS102',
        'Email: kabir.m@iiitu.ac.in',
        'Mobile: 9822221111',
        'Room: B-202',
        'Parent Name: Rajesh Mehta',
        'Guardian Contact: 9822223333',
        '---',
        'Name: Rohan Duplicate',
        'Student ID: 24BCS101',
        'Email: rohan.dup@iiitu.ac.in',
        'Mobile: 9833334444',
        'Room: B-203',
        'Parent Name: Test Parent',
        'Guardian Contact: 9833335555',
        '---',
        'Name: Bad Record',
        'Student ID: 24BCS103',
        'Email: not-an-email',
        'Mobile: 123',
        'Room: B-204',
        'Parent Name: Bad Parent',
        'Guardian Contact: 9844445555',
      ],
    ]);

    const formData = new FormData();
    formData.append('file', new Blob([pdfBuffer], { type: 'application/pdf' }), 'batch-2026.pdf');
    formData.append('hostelId', targetHostel.id);
    formData.append('academicYear', '2026-27');

    const parseRes = await fetch(`${baseUrl}/api/admin/students/bulk-import/parse`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: formData,
    });
    assert.equal(parseRes.status, 200);
    const parseJson = await parseRes.json();
    assert.equal(parseJson.data.numPages, 2);
    assert.equal(parseJson.data.totalExtracted, 5);
    assert.equal(parseJson.data.validCount, 2); // Rohan + Kabir
    assert.equal(parseJson.data.duplicateCount, 2); // Existing Student + Rohan Duplicate
    assert.equal(parseJson.data.invalidCount, 1); // Bad Record
    assert.equal(await User.countDocuments({ role: 'student' }), 1); // No DB writes during parse!
    console.log('✓ PASS: Multi-page PDF parsed (5 records: 2 valid, 2 duplicates, 1 invalid) with 0 DB writes');

    // 4. Edit Bad Record in preview & re-validate
    const editedRecords = parseJson.data.records.map((r) =>
      r.studentId === '24BCS103'
        ? { ...r, email: 'fixed.student@iiitu.ac.in', mobile: '9855556666' }
        : r
    );
    const valRes = await fetch(`${baseUrl}/api/admin/students/bulk-import/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        records: editedRecords,
        hostelId: targetHostel.id,
        academicYear: '2026-27',
      }),
    });
    assert.equal(valRes.status, 200);
    const valJson = await valRes.json();
    assert.equal(valJson.data.validCount, 3);
    assert.equal(valJson.data.invalidCount, 0);
    console.log('✓ PASS: Edited preview record re-validated (validCount=3)');

    // 5. Confirm Bulk Import + Idempotency check
    const idempotencyKey = 'test-batch-key-001';
    const confirmRes = await fetch(`${baseUrl}/api/admin/students/bulk-import/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        records: valJson.data.records,
        hostelId: targetHostel.id,
        academicYear: '2026-27',
        originalFilename: 'batch-2026.pdf',
        idempotencyKey,
      }),
    });
    assert.equal(confirmRes.status, 200);
    const confirmJson = await confirmRes.json();
    assert.equal(confirmJson.data.importedCount, 3);
    assert.equal(confirmJson.data.duplicateCount, 2);
    assert.equal(confirmJson.data.failedCount, 0);

    // Verify DB records: hostel, academicYear, roomNo, hashed password, linked parent
    const rohan = await User.findOne({ rollNumber: '24BCS101' }).select('+passwordHash');
    assert.equal(rohan.hostel, targetHostel.name);
    assert.equal(rohan.academicYear, '2026-27');
    assert.equal(rohan.roomNo, 'B-201');
    assert.ok(rohan.passwordHash && !rohan.passwordHash.includes('Student@2026!'));
    const parentDoc = await User.findOne({ email: 'mahesh.verma@parent.iiitu.ac.in' });
    assert.ok(parentDoc && parentDoc.role === 'parent');
    assert.ok(parentDoc.parentStudentIds.some((id) => id.equals(rohan._id)));
    console.log('✓ PASS: Imported 3 students with hostel, academicYear, room, hashed password, and linked parent');

    // 6. Repeated submission with same idempotencyKey does NOT create duplicates
    const repeatRes = await fetch(`${baseUrl}/api/admin/students/bulk-import/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        records: valJson.data.records,
        hostelId: targetHostel.id,
        academicYear: '2026-27',
        originalFilename: 'batch-2026.pdf',
        idempotencyKey,
      }),
    });
    assert.equal(repeatRes.status, 200);
    const repeatJson = await repeatRes.json();
    assert.equal(repeatJson.data.alreadyProcessed, true);
    assert.equal(await User.countDocuments({ role: 'student' }), 4); // 1 existing + 3 imported
    console.log('✓ PASS: Repeated import submission prevented duplicate creation');

    // 7. Import History & Individual Student Registration still work
    const histRes = await fetch(`${baseUrl}/api/admin/students/bulk-import/history`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(histRes.status, 200);
    const histJson = await histRes.json();
    assert.equal(histJson.data.length, 1);

    // Missing academicYear rejected with 400
    const missingYearRes = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'No Year Student',
        email: 'noyear@iiitu.ac.in',
        studentId: '24BCS998',
        mobile: '9899998887',
        hostel: targetHostel.name,
        room: 'C-102',
      }),
    });
    assert.equal(missingYearRes.status, 400);

    const singleRes = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Single Student',
        email: 'single@iiitu.ac.in',
        studentId: '24BCS999',
        mobile: '9899998888',
        hostel: targetHostel.name,
        room: 'C-101',
        academicYear: '2026-27',
        parentName: 'Single Parent',
        parentPhone: '9899997777',
      }),
    });
    assert.equal(singleRes.status, 201);
    const singleJson = await singleRes.json();
    assert.equal(singleJson.data.academicYear, '2026-27');

    // Edit student academicYear
    const editRes = await fetch(`${baseUrl}/api/admin/users/${singleJson.data.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        academicYear: '2027-28',
      }),
    });
    assert.equal(editRes.status, 200);
    const editJson = await editRes.json();
    assert.equal(editJson.data.academicYear, '2027-28');
    assert.equal(await User.countDocuments({ role: 'student' }), 5);
    console.log('✓ PASS: Import history, individual student registration with academicYear, and editing academicYear all work');

    console.log('\nAll Bulk Student PDF Import tests passed!');
  } finally {
    server.close();
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Bulk import test failed:', err);
  process.exit(1);
});
