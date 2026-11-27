import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import app from './src/app.js';
import User from './src/models/User.js';
import Hostel from './src/models/Hostel.js';
import LeaveApplication, { LEAVE_STATUSES } from './src/models/LeaveApplication.js';
import QrPass from './src/models/QrPass.js';
import { generatePass } from './src/services/qrPass.service.js';
import { signToken } from './src/config/jwt.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_iiitu_leavepass_super_secure_random_key_min_32';
process.env.JWT_EXPIRES_IN = '1d';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/student_deactivation_test';

async function run() {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();
  await Hostel.ensureDefaultHostels();

  const passwordHash = await User.hashPassword('TestPass@2026!');
  const admin = await User.create({
    name: 'Dr. Prince Sharma',
    email: 'admin.deact@college.edu',
    passwordHash,
    role: 'admin',
    isActive: true,
  });
  const warden = await User.create({
    name: 'Rajesh Kumar',
    email: 'warden.deact@college.edu',
    passwordHash,
    role: 'warden',
    hostel: 'Aryabhata Boys Hostel',
    isActive: true,
  });
  const student1 = await User.create({
    name: 'Student Alpha',
    email: 'alpha@iiitu.ac.in',
    passwordHash,
    role: 'student',
    rollNumber: '24BCS501',
    hostel: 'Aryabhata Boys Hostel',
    roomNo: 'B-101',
    phone: '9876543210',
    academicYear: '2026-27',
    isActive: true,
  });
  const student2 = await User.create({
    name: 'Student Beta',
    email: 'beta@iiitu.ac.in',
    passwordHash,
    role: 'student',
    rollNumber: '24BCS502',
    hostel: 'Aryabhata Boys Hostel',
    roomNo: 'B-102',
    phone: '9876543211',
    academicYear: '2026-27',
    isActive: true,
  });
  const student3 = await User.create({
    name: 'Student Gamma',
    email: 'gamma@iiitu.ac.in',
    passwordHash,
    role: 'student',
    rollNumber: '24BCS503',
    hostel: 'Gargi Girls Hostel',
    roomNo: 'G-101',
    phone: '9876543212',
    academicYear: '2026-27',
    isActive: true,
  });

  // Historical approved leave + active QR pass for student1
  const historicalLeave = await LeaveApplication.create({
    applicationId: 'LA-2026-HIST01',
    student: student1._id,
    studentId: student1.rollNumber,
    studentName: student1.name,
    hostel: student1.hostel,
    room: student1.roomNo,
    leaveType: 'Home Visit',
    startDate: '2026-12-01',
    endDate: '2026-12-03',
    destination: 'Shimla',
    reason: 'Family event at home for three days',
    parentName: 'Parent Alpha',
    parentPhone: '9811111111',
    status: LEAVE_STATUSES.APPROVED,
    headWardenApprovedAt: new Date(),
  });
  await generatePass(historicalLeave._id);

  const adminToken = signToken(admin);
  const wardenToken = signToken(warden);
  const student1Token = signToken(student1);
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Unauthorized role cannot deactivate
    const unauth = await fetch(`${baseUrl}/api/admin/students/${student1._id}/deactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${wardenToken}` },
      body: JSON.stringify({ reason: 'Hostel Vacated' }),
    });
    assert.equal(unauth.status, 403);
    console.log('✓ PASS: Unauthorized role (warden) blocked from deactivating student (403)');

    // 2. Deactivate student1 as Graduated / Passed Out
    const deactRes = await fetch(`${baseUrl}/api/admin/students/${student1._id}/deactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        reason: 'Graduated / Passed Out',
        remarks: 'Completed B.Tech 2026',
      }),
    });
    assert.equal(deactRes.status, 200);
    const deactJson = await deactRes.json();
    assert.equal(deactJson.data.isActive, false);
    assert.equal(deactJson.data.deactivationReason, 'Graduated / Passed Out');
    assert.equal(deactJson.data.previousHostel, 'Aryabhata Boys Hostel');
    assert.equal(deactJson.data.previousRoom, 'B-101');

    // Active QR pass revoked
    const activePasses = await QrPass.countDocuments({ student: student1._id, revokedAt: null });
    assert.equal(activePasses, 0);
    console.log('✓ PASS: Active student deactivated, previous allocation preserved, active QR pass revoked');

    // 3. Deactivated student cannot log in or submit new leave requests
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alpha@iiitu.ac.in', password: 'TestPass@2026!' }),
    });
    assert.equal(loginRes.status, 401);

    const applyRes = await fetch(`${baseUrl}/api/leaves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${student1Token}` },
      body: JSON.stringify({
        leaveType: 'Home Visit',
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        destination: 'Delhi',
        reason: 'Attempting leave while deactivated',
        parentName: 'Parent Alpha',
        parentPhone: '9811111111',
      }),
    });
    assert.equal(applyRes.status, 401);
    console.log('✓ PASS: Deactivated student cannot log in (401) or create new leave (401)');

    // 4. Historical leave record preserved & accessible to warden/admin
    const histRes = await fetch(`${baseUrl}/api/leaves/LA-2026-HIST01`, {
      headers: { Authorization: `Bearer ${wardenToken}` },
    });
    assert.equal(histRes.status, 200);
    console.log('✓ PASS: Historical leave record preserved and accessible to authorized authority');

    // 5. Dashboard stats reflect 2 active, 1 inactive, 1 graduated
    let statsRes = await fetch(`${baseUrl}/api/admin/dashboard-stats`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    let statsJson = await statsRes.json();
    assert.equal(statsJson.data.totalStudents, 2);
    assert.equal(statsJson.data.inactiveStudents, 1);
    assert.equal(statsJson.data.graduatedStudents, 1);
    console.log('✓ PASS: Dashboard counts updated (active=2, inactive=1, graduated=1)');

    // 6. Reactivation requires valid hostel & room (does not blindly restore old allocation)
    const badReact = await fetch(`${baseUrl}/api/admin/students/${student1._id}/reactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ hostel: 'NonExistent Hostel', room: 'X-1' }),
    });
    assert.equal(badReact.status, 400);

    const reactRes = await fetch(`${baseUrl}/api/admin/students/${student1._id}/reactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        hostel: 'Ramanujan Postgrad Hall',
        room: 'R-301',
        remarks: 'Re-enrolled for M.Tech',
      }),
    });
    assert.equal(reactRes.status, 200);
    const reactJson = await reactRes.json();
    assert.equal(reactJson.data.isActive, true);
    assert.equal(reactJson.data.hostel, 'Ramanujan Postgrad Hall');
    assert.equal(reactJson.data.room, 'R-301');
    assert.equal(reactJson.data.accountAuditHistory.length, 2);
    console.log('✓ PASS: Reactivation validated new hostel/room and restored account with audit trail');

    // 7. Bulk deactivation requires confirmation and updates dashboard counts
    const unconfirmedBulk = await fetch(`${baseUrl}/api/admin/students/bulk-deactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        studentIds: [student2._id.toString(), student3._id.toString()],
        reason: 'Hostel Vacated',
        confirmed: false,
      }),
    });
    assert.equal(unconfirmedBulk.status, 400);

    const bulkRes = await fetch(`${baseUrl}/api/admin/students/bulk-deactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        studentIds: [student2._id.toString(), student3._id.toString()],
        reason: 'Hostel Vacated',
        remarks: 'End of semester checkout',
        confirmed: true,
      }),
    });
    assert.equal(bulkRes.status, 200);
    const bulkJson = await bulkRes.json();
    assert.equal(bulkJson.data.successCount, 2);
    assert.equal(bulkJson.data.failedCount, 0);

    statsRes = await fetch(`${baseUrl}/api/admin/dashboard-stats`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    statsJson = await statsRes.json();
    assert.equal(statsJson.data.totalStudents, 1);
    assert.equal(statsJson.data.inactiveStudents, 2);
    assert.equal(statsJson.data.graduatedStudents, 0);
    console.log('✓ PASS: Bulk deactivation succeeded (2 deactivated) and dashboard counts updated');

    // 8. Single DELETE /api/admin/students/:id and POST /api/admin/students/bulk-delete
    const delTarget = await User.create({
      name: 'Delete Target',
      email: 'deltarget@iiitu.ac.in',
      passwordHash,
      role: 'student',
      rollNumber: '24BCS599',
      hostel: 'Aryabhata Boys Hostel',
      roomNo: 'B-999',
      phone: '9876543999',
      academicYear: '2026-27',
      isActive: true,
    });
    const delUnauth = await fetch(`${baseUrl}/api/admin/students/${delTarget._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${wardenToken}` },
    });
    assert.equal(delUnauth.status, 403);

    const delRes = await fetch(`${baseUrl}/api/admin/students/${delTarget._id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ remarks: 'Single delete test' }),
    });
    assert.equal(delRes.status, 200);

    const activeListRes = await fetch(`${baseUrl}/api/admin/users?role=student`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const activeListJson = await activeListRes.json();
    assert.ok(!activeListJson.data.some((s) => s.id === delTarget._id.toString()));

    const bulkDelTarget = await User.create({
      name: 'Bulk Delete Target',
      email: 'bulkdel@iiitu.ac.in',
      passwordHash,
      role: 'student',
      rollNumber: '24BCS598',
      hostel: 'Aryabhata Boys Hostel',
      roomNo: 'B-998',
      phone: '9876543998',
      academicYear: '2026-27',
      isActive: true,
    });
    const bulkDelRes = await fetch(`${baseUrl}/api/admin/students/bulk-delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        studentIds: [bulkDelTarget._id.toString()],
        confirmed: true,
      }),
    });
    assert.equal(bulkDelRes.status, 200);
    const bulkDelJson = await bulkDelRes.json();
    assert.equal(bulkDelJson.data.successCount, 1);
    console.log('✓ PASS: Single delete & bulk delete soft-delete students, block 403 for non-admin, and hide from active directory');

    console.log('\nAll Student Deactivation, Archival & Reactivation tests passed!');
  } finally {
    server.close();
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Deactivation test failed:', err);
  process.exit(1);
});
