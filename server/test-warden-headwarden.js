import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import http from 'node:http';
import app from './src/app.js';
import User from './src/models/User.js';
import LeaveApplication, { LEAVE_STATUSES } from './src/models/LeaveApplication.js';
import QrPass from './src/models/QrPass.js';
import { signToken } from './src/config/jwt.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_iiitu_leavepass_super_secure_random_key_min_32';
process.env.JWT_EXPIRES_IN = '1d';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/warden_headwarden_regression_test';

function request(server, { method = 'GET', path = '/', token = null, body = null }) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const req = http.request(
      { hostname: '127.0.0.1', port: addr.port, path, method, headers },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            json = raw;
          }
          resolve({ status: res.statusCode, json });
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function run() {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();

  const passwordHash = await User.hashPassword('TestPass@2026!');
  const student = await User.create({
    name: 'Test Student',
    email: 'student.reg@college.edu',
    passwordHash,
    role: 'student',
    rollNumber: '22BCE9999',
    hostel: 'Aryabhata Boys Hostel',
    roomNo: 'B-101',
    isActive: true,
  });
  const parent = await User.create({
    name: 'Test Parent',
    email: 'parent.reg@college.edu',
    passwordHash,
    role: 'parent',
    parentStudentIds: [student._id],
    isActive: true,
  });
  const warden = await User.create({
    name: 'Rajesh Kumar',
    email: 'warden.reg@college.edu',
    passwordHash,
    role: 'warden',
    hostel: 'Aryabhata Boys Hostel',
    isActive: true,
  });
  const headWarden = await User.create({
    name: 'Dr. Sunita Verma',
    email: 'headwarden.reg@college.edu',
    passwordHash,
    role: 'head_warden',
    isActive: true,
  });
  const security = await User.create({
    name: 'Guard Reg',
    email: 'security.reg@college.edu',
    passwordHash,
    role: 'security',
    isActive: true,
  });

  const studentToken = signToken(student);
  const parentToken = signToken(parent);
  const wardenToken = signToken(warden);
  const headWardenToken = signToken(headWarden);
  const securityToken = signToken(security);

  const now = new Date();
  const leaveApp = await LeaveApplication.create({
    applicationId: 'LA-2026-REG001',
    student: student._id,
    studentId: student.rollNumber,
    studentName: student.name,
    hostel: student.hostel,
    room: student.roomNo,
    leaveType: 'Home Visit',
    startDate: '2026-12-01',
    endDate: '2026-12-05',
    destination: 'Shimla',
    reason: 'Family function at home for five days',
    parentName: parent.name,
    parentPhone: '9876543210',
    status: LEAVE_STATUSES.PARENT_VERIFIED,
    parentVerifiedAt: now,
    parentVerifiedBy: 'Test Parent (Father)',
    history: [
      { stage: 'Application Submitted', timestamp: now, note: 'Submitted' },
      { stage: 'Parent Verification', timestamp: now, note: 'Verified via OTP' },
    ],
  });

  const server = app.listen(0);
  let passed = 0;

  try {
    // 1. Parent Verified application cannot be final-approved by Head Warden directly
    const directFinal = await request(server, {
      method: 'POST',
      path: `/api/leaves/${leaveApp.applicationId}/approve-head-warden`,
      token: headWardenToken,
      body: { remarks: 'Premature final approve' },
    });
    assert.equal(directFinal.status, 400);
    console.log('✓ PASS: Parent Verified application is not treated as final approval pending');
    passed++;

    // 2. Unauthorized roles cannot perform Warden or Head Warden approvals
    for (const [roleName, tok] of [
      ['student', studentToken],
      ['parent', parentToken],
      ['security', securityToken],
    ]) {
      const r1 = await request(server, {
        method: 'POST',
        path: `/api/leaves/${leaveApp.applicationId}/approve-warden`,
        token: tok,
      });
      assert.equal(r1.status, 403, `${roleName} should get 403 on approve-warden`);
    }
    const wardenOnFinal = await request(server, {
      method: 'POST',
      path: `/api/leaves/${leaveApp.applicationId}/approve-head-warden`,
      token: wardenToken,
    });
    assert.equal(wardenOnFinal.status, 403);
    console.log('✓ PASS: Unauthorized roles cannot perform Warden or Head Warden approvals');
    passed++;

    // 3. Parent Verified -> Warden Approved (Pending Head Warden Approval)
    const wardenApprove = await request(server, {
      method: 'POST',
      path: `/api/leaves/${leaveApp.applicationId}/approve-warden`,
      token: wardenToken,
      body: { remarks: 'Recommended by Warden' },
    });
    assert.equal(wardenApprove.status, 200);
    assert.equal(wardenApprove.json.data.status, LEAVE_STATUSES.PENDING_HEAD_WARDEN);
    assert.ok(wardenApprove.json.data.wardenApprovedAt);
    assert.equal(wardenApprove.json.data.wardenApprovedBy, 'Rajesh Kumar');
    console.log('✓ PASS: Parent Verified -> Pending Head Warden Approval transition works');
    passed++;

    // 4. Repeated Warden approval rejected and does not duplicate history
    const repeatWarden = await request(server, {
      method: 'POST',
      path: `/api/leaves/${leaveApp.applicationId}/approve-warden`,
      token: wardenToken,
    });
    assert.equal(repeatWarden.status, 400);
    const afterRepeatWarden = await LeaveApplication.findById(leaveApp._id);
    assert.equal(
      afterRepeatWarden.history.filter((h) => h.stage === 'Warden Approval').length,
      1
    );
    console.log('✓ PASS: Repeated Warden approval rejected without duplicate history');
    passed++;

    // 5. Warden Approved application appears in Head Warden queue (GET /api/leaves)
    const hwQueue = await request(server, {
      method: 'GET',
      path: '/api/leaves',
      token: headWardenToken,
    });
    assert.equal(hwQueue.status, 200);
    const pendingFinal = hwQueue.json.data.filter(
      (a) => a.status === LEAVE_STATUSES.PENDING_HEAD_WARDEN
    );
    assert.equal(pendingFinal.length, 1);
    assert.equal(pendingFinal[0].applicationId, 'LA-2026-REG001');
    console.log('✓ PASS: Warden Approved application appears in Head Warden queue');
    passed++;

    // 6. Head Warden final approval updates status to Approved & creates 1 active QrPass
    const hwApprove = await request(server, {
      method: 'POST',
      path: `/api/leaves/${leaveApp.applicationId}/approve-head-warden`,
      token: headWardenToken,
      body: { remarks: 'Final approval granted' },
    });
    assert.equal(hwApprove.status, 200);
    assert.equal(hwApprove.json.data.status, LEAVE_STATUSES.APPROVED);
    assert.ok(hwApprove.json.data.headWardenApprovedAt);
    assert.equal(hwApprove.json.data.headWardenApprovedBy, 'Dr. Sunita Verma');
    assert.ok(hwApprove.json.data.leaveToken);

    const qrPasses = await QrPass.find({ application: leaveApp._id, revokedAt: null });
    assert.equal(qrPasses.length, 1);
    console.log('✓ PASS: Head Warden final approval updates status to Approved and generates 1 QrPass');
    passed++;

    // 7. Final-approved application appears in sanctioned leaves & repeated approval blocked
    const hwAfter = await request(server, {
      method: 'GET',
      path: '/api/leaves',
      token: headWardenToken,
    });
    const sanctioned = hwAfter.json.data.filter((a) => a.status === LEAVE_STATUSES.APPROVED);
    assert.equal(sanctioned.length, 1);
    assert.equal(sanctioned[0].applicationId, 'LA-2026-REG001');

    const repeatFinal = await request(server, {
      method: 'POST',
      path: `/api/leaves/${leaveApp.applicationId}/approve-head-warden`,
      token: headWardenToken,
    });
    assert.equal(repeatFinal.status, 400);
    const finalDoc = await LeaveApplication.findById(leaveApp._id);
    assert.equal(
      finalDoc.history.filter((h) => h.stage === 'Head Warden Approval').length,
      1
    );
    assert.equal(await QrPass.countDocuments({ application: leaveApp._id }), 1);
    console.log('✓ PASS: Sanctioned leaves updated and repeated final approval creates no duplicate history/QR pass');
    passed++;

    console.log(`\nAll ${passed} Warden -> Head Warden regression assertions passed!`);
  } finally {
    server.close();
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Regression test failed:', err);
  process.exit(1);
});

