import mongoose from 'mongoose';
import { Readable } from 'stream';
import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import fs from 'fs';
import net from 'net';
import app from './src/app.js';
import User from './src/models/User.js';
import LeaveApplication, { LEAVE_STATUSES } from './src/models/LeaveApplication.js';
import { signToken } from './src/config/jwt.js';

// Setup environment for testing
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_iiitu_leavepass_super_secure_random_key_min_32';
process.env.JWT_EXPIRES_IN = '1d';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

/**
 * In-memory HTTP request dispatcher for Express applications.
 */
function dispatch(expressApp, { method = 'GET', url = '/', headers = {}, body = null }) {
  return new Promise((resolve) => {
    const rawBody = body !== null ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const bodyBuffer = rawBody ? Buffer.from(rawBody) : Buffer.alloc(0);
    const req = Readable.from(rawBody ? [bodyBuffer] : []);

    req.method = method.toUpperCase();
    req.url = url;
    req.headers = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    if (rawBody && !req.headers['content-type']) {
      req.headers['content-type'] = 'application/json';
    }
    if (rawBody) {
      req.headers['content-length'] = String(bodyBuffer.length);
    }

    let statusCode = 200;
    const resHeaders = {};
    let resBody = '';

    const res = new EventEmitter();
    res.statusCode = 200;
    res.setHeader = (k, v) => {
      resHeaders[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => resHeaders[k.toLowerCase()];
    res.status = (code) => {
      res.statusCode = code;
      statusCode = code;
      return res;
    };
    res.json = (data) => {
      res.setHeader('content-type', 'application/json');
      resBody = JSON.stringify(data);
      res.emit('finish');
      resolve({ status: statusCode, body: JSON.parse(resBody), headers: resHeaders });
    };
    res.send = (data) => {
      resBody = data;
      res.emit('finish');
      resolve({ status: statusCode, body: data, headers: resHeaders });
    };
    res.end = (chunk) => {
      if (chunk) resBody += chunk;
      res.emit('finish');
      try {
        resolve({ status: statusCode, body: JSON.parse(resBody), headers: resHeaders });
      } catch {
        resolve({ status: statusCode, body: resBody, headers: resHeaders });
      }
    };

    expressApp(req, res);
  });
}

function checkPort(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function ensureMongoInstance() {
  const is27017Open = await checkPort(27017);
  if (is27017Open) {
    return {
      uri: 'mongodb://127.0.0.1:27017/iiitu_leavepass_test_isolated',
      cleanup: async () => {},
    };
  }

  const testDbDir = `/tmp/iiitu_leave_test_db_${Date.now()}`;
  fs.mkdirSync(testDbDir, { recursive: true });

  const mongodPath = fs.existsSync('/usr/local/mongodb/bin/mongod')
    ? '/usr/local/mongodb/bin/mongod'
    : 'mongod';

  const child = spawn(mongodPath, ['--dbpath', testDbDir, '--port', '27018', '--bind_ip', '127.0.0.1'], {
    stdio: 'pipe',
  });

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('Timed out waiting for test mongod instance on 27018 to start'));
    }, 7000);

    child.stdout.on('data', (d) => {
      if (d.toString().includes('Waiting for connections')) {
        clearTimeout(timeout);
        resolve();
      }
    });

    child.stderr.on('data', (_d) => {});

    child.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });

  return {
    uri: 'mongodb://127.0.0.1:27018/iiitu_leavepass_test_isolated',
    cleanup: async () => {
      return new Promise((resolve) => {
        child.on('exit', () => {
          try {
            fs.rmSync(testDbDir, { recursive: true, force: true });
          } catch {}
          resolve();
        });
        child.kill('SIGINT');
      });
    },
  };
}

async function runTestSuite() {
  console.log('================================================================');
  console.log(' IIITU LeavePass — Phase 2.3: Leave Application Test Suite');
  console.log('================================================================\n');

  let mongoInstance;
  try {
    mongoInstance = await ensureMongoInstance();
    console.log(`[Test Environment] Connecting to isolated test database: ${mongoInstance.uri}`);
    await mongoose.connect(mongoInstance.uri, { autoIndex: true, serverSelectionTimeoutMS: 5000 });
    // Clean test collections only
    await User.deleteMany({});
    await LeaveApplication.deleteMany({});
  } catch (err) {
    console.error('[FATAL TEST SETUP ERROR]: Could not start or connect to isolated test database:', err.message);
    process.exit(1);
  }

  try {
    // -------------------------------------------------------------------------
    // Setup Test Personas
    // -------------------------------------------------------------------------
    const passwordHash = await User.hashPassword('Pass123!@#');

    // Student 1 (Aarav)
    const student1 = await User.create({
      name: 'Aarav Sharma',
      email: 'aarav@college.edu',
      passwordHash,
      role: 'student',
      rollNumber: '22BCE1045',
      hostel: 'Aryabhata Boys Hostel',
      roomNo: 'B-204',
      isActive: true,
    });
    const tokenStudent1 = signToken(student1);

    // Student 2 (Ananya)
    const student2 = await User.create({
      name: 'Ananya Verma',
      email: 'ananya@college.edu',
      passwordHash,
      role: 'student',
      rollNumber: '22BCE1092',
      hostel: 'Gargi Girls Hostel',
      roomNo: 'G-112',
      isActive: true,
    });
    const tokenStudent2 = signToken(student2);

    // Parent Linked (Suresh linked to Aarav)
    const parentLinked = await User.create({
      name: 'Suresh Sharma',
      email: 'suresh@parent.college.edu',
      passwordHash,
      role: 'parent',
      relationship: 'Father',
      parentStudentIds: [student1._id],
      isActive: true,
    });
    const tokenParentLinked = signToken(parentLinked);

    // Parent Unlinked (Ramesh linked to Ananya)
    const parentUnlinked = await User.create({
      name: 'Ramesh Verma',
      email: 'ramesh@parent.college.edu',
      passwordHash,
      role: 'parent',
      relationship: 'Father',
      parentStudentIds: [student2._id],
      isActive: true,
    });
    const tokenParentUnlinked = signToken(parentUnlinked);

    // Warden (Rajesh)
    const warden = await User.create({
      name: 'Rajesh Kumar',
      email: 'warden@college.edu',
      passwordHash,
      role: 'warden',
      hostel: 'Aryabhata Boys Hostel',
      isActive: true,
    });
    const tokenWarden = signToken(warden);

    // Head Warden (Dr. Sunita)
    const headWarden = await User.create({
      name: 'Dr. Sunita Verma',
      email: 'chiefwarden@college.edu',
      passwordHash,
      role: 'head_warden',
      isActive: true,
    });
    const tokenHeadWarden = signToken(headWarden);

    // Security (Vikram)
    const security = await User.create({
      name: 'Vikram Singh',
      email: 'security@college.edu',
      passwordHash,
      role: 'security',
      isActive: true,
    });
    const tokenSecurity = signToken(security);

    // -------------------------------------------------------------------------
    // Test Group 1: Student Application Creation
    // -------------------------------------------------------------------------
    console.log('Test Group 1: Student Application Creation & Validation');

    // 1.1 Successful application creation
    const createRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Home Visit',
        startDate: '2026-09-12',
        startTime: '08:00',
        endDate: '2026-09-15',
        expectedReturnTime: '20:00',
        destination: 'Jaipur, Rajasthan',
        reason: 'Attending elder sister marriage ceremony and family gathering.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });

    assert(createRes.status === 201, 'Student creates leave application with HTTP 201');
    assert(createRes.body.success === true, 'Response reports success: true');
    assert(createRes.body.data.status === LEAVE_STATUSES.PENDING_PARENT, 'Initial status is Pending Parent Verification');
    assert(createRes.body.data.student === student1._id.toString(), 'Student ID is securely derived from req.user');
    assert(createRes.body.data.studentId === '22BCE1045', 'Student roll number matches authenticated user');
    assert(createRes.body.data.applicationId.startsWith('LA-'), 'Application ID is generated with LA- prefix');
    assert(createRes.body.data.history.length === 1, 'Initial history timeline entry recorded');

    const app1Id = createRes.body.data.applicationId;

    // 1.2 Validation errors: missing required fields
    const missingDateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Home Visit',
        destination: 'Jaipur',
        reason: 'Valid length reason for trip.',
        parentName: 'Parent',
        parentPhone: '9876543210',
      },
    });
    assert(missingDateRes.status === 400, 'Missing start/end date returns HTTP 400');

    // 1.3 Validation error: return date before start date
    const invalidDateOrderRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Home Visit',
        startDate: '2026-09-20',
        endDate: '2026-09-15',
        destination: 'Jaipur',
        reason: 'Valid length reason for trip.',
        parentName: 'Parent',
        parentPhone: '9876543210',
      },
    });
    assert(invalidDateOrderRes.status === 400, 'Return date earlier than start date returns HTTP 400');

    // 1.4 Validation error: short reason
    const shortReasonRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Home Visit',
        startDate: '2026-09-12',
        endDate: '2026-09-15',
        destination: 'Jaipur',
        reason: 'Too short',
        parentName: 'Parent',
        parentPhone: '9876543210',
      },
    });
    assert(shortReasonRes.status === 400, 'Reason under 10 chars returns HTTP 400');

    // 1.5 Draft application
    const draftRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Medical',
        destination: 'Hospital',
        reason: 'Draft visit',
        isDraft: true,
      },
    });
    assert(draftRes.status === 201, 'Student can save draft application with HTTP 201');
    assert(draftRes.body.data.status === LEAVE_STATUSES.DRAFT, 'Draft application status is Draft');

    // -------------------------------------------------------------------------
    // Test Group 2: Student Privacy & Access Scoping
    // -------------------------------------------------------------------------
    console.log('\nTest Group 2: Access Scoping & Ownership Privacy');

    // Student 1 views their own applications
    const student1List = await dispatch(app, {
      method: 'GET',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
    });
    assert(student1List.status === 200, 'Student 1 can fetch their applications');
    assert(student1List.body.data.length === 2, 'Student 1 sees their 2 applications');

    // Student 2 lists applications -> sees 0
    const student2List = await dispatch(app, {
      method: 'GET',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent2}` },
    });
    assert(student2List.status === 200, 'Student 2 fetches empty list');
    assert(student2List.body.data.length === 0, 'Student 2 cannot see Student 1 applications');

    // Student 2 attempts to GET Student 1 application detail -> 403 Forbidden
    const student2DetailRes = await dispatch(app, {
      method: 'GET',
      url: `/api/leaves/${app1Id}`,
      headers: { Authorization: `Bearer ${tokenStudent2}` },
    });
    assert(student2DetailRes.status === 403, 'Student 2 accessing Student 1 application returns HTTP 403 Forbidden');

    // -------------------------------------------------------------------------
    // Test Group 3: Parent Scoping & Authorization
    // -------------------------------------------------------------------------
    console.log('\nTest Group 3: Parent Scoping & Guardian Verification');

    // Linked parent lists applications -> sees Student 1 application
    const parentLinkedApps = await dispatch(app, {
      method: 'GET',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenParentLinked}` },
    });
    assert(parentLinkedApps.status === 200, 'Linked parent lists applications');
    assert(parentLinkedApps.body.data.length >= 1, 'Linked parent can see student 1 applications');

    // Unlinked parent lists applications -> sees 0
    const parentUnlinkedApps = await dispatch(app, {
      method: 'GET',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenParentUnlinked}` },
    });
    assert(parentUnlinkedApps.status === 200, 'Unlinked parent returns 200');
    assert(parentUnlinkedApps.body.data.length === 0, 'Unlinked parent cannot see student 1 applications');

    // Unlinked parent attempts to access Student 1 application -> 403 Forbidden
    const unlinkedDetailRes = await dispatch(app, {
      method: 'GET',
      url: `/api/leaves/${app1Id}`,
      headers: { Authorization: `Bearer ${tokenParentUnlinked}` },
    });
    assert(unlinkedDetailRes.status === 403, 'Unlinked parent accessing student 1 application returns HTTP 403 Forbidden');

    // Unlinked parent attempts to respond to Student 1 request -> 403 Forbidden
    const unlinkedRespondRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/parent-respond`,
      headers: { Authorization: `Bearer ${tokenParentUnlinked}` },
      body: { decision: 'approve', otpVerified: true },
    });
    assert(unlinkedRespondRes.status === 403, 'Unlinked parent cannot respond to student request (HTTP 403)');

    // -------------------------------------------------------------------------
    // Test Group 4: Valid Parent Verification & Decision
    // -------------------------------------------------------------------------
    console.log('\nTest Group 4: Valid Parent Approval and Rejection');

    // Linked parent approves with OTP
    const parentApproveRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/parent-respond`,
      headers: { Authorization: `Bearer ${tokenParentLinked}` },
      body: {
        decision: 'approve',
        otpVerified: true,
        remarks: 'Confirmed travel plans with Aarav.',
      },
    });
    assert(parentApproveRes.status === 200, 'Linked parent approves request with HTTP 200');
    assert(parentApproveRes.body.data.status === LEAVE_STATUSES.PARENT_VERIFIED, 'Status transitions to Parent Verified');
    assert(parentApproveRes.body.data.parentVerifiedAt !== null, 'parentVerifiedAt timestamp is recorded');

    // Duplicate parent decision attempt -> 400
    const duplicateParentRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/parent-respond`,
      headers: { Authorization: `Bearer ${tokenParentLinked}` },
      body: { decision: 'approve', otpVerified: true },
    });
    assert(duplicateParentRes.status === 400, 'Duplicate parent response rejected with HTTP 400');

    // Test Parent Rejection on a fresh application
    const app2CreateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Academic',
        startDate: '2026-10-01',
        endDate: '2026-10-03',
        destination: 'Delhi',
        reason: 'Conference attendance and workshop participation.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    const app2Id = app2CreateRes.body.data.applicationId;

    const parentRejectRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app2Id}/parent-respond`,
      headers: { Authorization: `Bearer ${tokenParentLinked}` },
      body: {
        decision: 'reject',
        remarks: 'Exams scheduled during this time window.',
      },
    });
    assert(parentRejectRes.status === 200, 'Parent rejection succeeds with HTTP 200');
    assert(parentRejectRes.body.data.status === LEAVE_STATUSES.REJECTED, 'Status transitions to Rejected');
    assert(parentRejectRes.body.data.rejectionReason.includes('Exams scheduled'), 'Rejection reason is recorded');

    // -------------------------------------------------------------------------
    // Test Group 5: Role Permissions & Authority Approvals
    // -------------------------------------------------------------------------
    console.log('\nTest Group 5: Warden Recommendation & Head Warden Final Approval');

    // Unauthorized role attempts approval (Student tries to approve as Warden)
    const unauthorizedWardenRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: { remarks: 'I approve myself' },
    });
    assert(unauthorizedWardenRes.status === 403, 'Student cannot approve as Warden (HTTP 403 Forbidden)');

    // Warden approves App 1 (which is Parent Verified)
    const wardenApproveRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { remarks: 'Attendance verified. Recommended.' },
    });
    assert(wardenApproveRes.status === 200, 'Warden approval succeeds with HTTP 200');
    assert(wardenApproveRes.body.data.status === LEAVE_STATUSES.PENDING_HEAD_WARDEN, 'Status transitions to Pending Head Warden Approval');
    assert(wardenApproveRes.body.data.wardenApprovedBy === warden.name, 'wardenApprovedBy is recorded');

    // Duplicate Warden approval attempt -> 400
    const duplicateWardenRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { remarks: 'Duplicate' },
    });
    assert(duplicateWardenRes.status === 400, 'Duplicate warden recommendation is rejected with HTTP 400');

    // Warden attempts final Head Warden approval -> 403 Forbidden
    const wardenHeadApproveRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/approve-head-warden`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { remarks: 'Warden trying to give final approval' },
    });
    assert(wardenHeadApproveRes.status === 403, 'Warden cannot give final Head Warden approval (HTTP 403 Forbidden)');

    // Head Warden final approval
    const headWardenApproveRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/approve-head-warden`,
      headers: { Authorization: `Bearer ${tokenHeadWarden}` },
      body: { remarks: 'Approved. Strictly adhere to check-in timings.' },
    });
    assert(headWardenApproveRes.status === 200, 'Head Warden final approval succeeds with HTTP 200');
    assert(headWardenApproveRes.body.data.status === LEAVE_STATUSES.APPROVED, 'Status transitions to Approved');
    assert(headWardenApproveRes.body.data.leaveToken.startsWith('LP-'), 'Leave token generated with LP- prefix');
    assert(headWardenApproveRes.body.data.tokenExpiresAt !== null, 'Token expiration date is assigned');

    const generatedToken = headWardenApproveRes.body.data.leaveToken;

    // Duplicate Head Warden approval attempt -> 400
    const duplicateHeadRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/approve-head-warden`,
      headers: { Authorization: `Bearer ${tokenHeadWarden}` },
      body: { remarks: 'Duplicate' },
    });
    assert(duplicateHeadRes.status === 400, 'Duplicate Head Warden approval rejected with HTTP 400');

    // -------------------------------------------------------------------------
    // Test Group 6: Security Terminal Operations (Validate, Exit, Return)
    // -------------------------------------------------------------------------
    console.log('\nTest Group 6: Security Terminal — Token Validation, Exit & Return');

    // 6.1 Validate token
    const validateRes = await dispatch(app, {
      method: 'GET',
      url: `/api/leaves/validate-token/${generatedToken}`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
    });
    assert(validateRes.status === 200, 'Security token validation returns HTTP 200');
    assert(validateRes.body.data.status === 'VALID', 'Token status is VALID for approved pass');

    // 6.2 Validate invalid token
    const invalidTokenRes = await dispatch(app, {
      method: 'GET',
      url: '/api/leaves/validate-token/LP-INVALID-9999',
      headers: { Authorization: `Bearer ${tokenSecurity}` },
    });
    assert(invalidTokenRes.body.data.status === 'INVALID', 'Non-existent token reports status: INVALID');

    // 6.3 Student tries to record exit -> 403 Forbidden
    const studentExitRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/record-exit`,
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: { gate: 'Gate #1' },
    });
    assert(studentExitRes.status === 403, 'Student cannot record exit (HTTP 403 Forbidden)');

    // 6.4 Security records Exit
    const exitRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/record-exit`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
      body: { gate: 'Gate #1 (Main)' },
    });
    assert(exitRes.status === 200, 'Security records exit with HTTP 200');
    assert(exitRes.body.data.status === LEAVE_STATUSES.EXIT_RECORDED, 'Status transitions to Exit Recorded');
    assert(exitRes.body.data.exitRecordedAt !== null, 'exitRecordedAt timestamp is recorded');

    // 6.5 Duplicate Exit attempt -> 400
    const duplicateExitRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/record-exit`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
      body: { gate: 'Gate #1 (Main)' },
    });
    assert(duplicateExitRes.status === 400, 'Duplicate exit recording rejected with HTTP 400');

    // Validate token after exit
    const validateAfterExit = await dispatch(app, {
      method: 'GET',
      url: `/api/leaves/validate-token/${generatedToken}`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
    });
    assert(validateAfterExit.body.data.status === 'VALID_FOR_RETURN', 'Token reports VALID_FOR_RETURN after exit');

    // 6.6 Security records Return
    const returnRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/record-return`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
      body: { gate: 'Gate #1 (Main)', remarks: 'Returned on time' },
    });
    assert(returnRes.status === 200, 'Security records return with HTTP 200');
    assert(returnRes.body.data.status === LEAVE_STATUSES.COMPLETED, 'Status transitions to Completed');
    assert(returnRes.body.data.returnRecordedAt !== null, 'returnRecordedAt timestamp is recorded');

    // 6.7 Duplicate Return attempt -> 400
    const duplicateReturnRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/record-return`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
      body: { gate: 'Gate #1 (Main)' },
    });
    assert(duplicateReturnRes.status === 400, 'Duplicate return recording rejected with HTTP 400');

    // Validate token after completion
    const validateAfterComplete = await dispatch(app, {
      method: 'GET',
      url: `/api/leaves/validate-token/${generatedToken}`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
    });
    assert(validateAfterComplete.body.data.status === 'ALREADY_USED', 'Token reports ALREADY_USED after completion');

    // -------------------------------------------------------------------------
    // Test Group 7: Invalid Lifecycle Transitions & Rejection Rules
    // -------------------------------------------------------------------------
    console.log('\nTest Group 7: Invalid Lifecycle Transitions');

    // Attempting to record return without exit on a new approved pass
    const app3Res = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Other',
        startDate: '2026-10-10',
        endDate: '2026-10-12',
        destination: 'Chandigarh',
        reason: 'Personal errands in hometown during weekend.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    const app3Id = app3Res.body.data.applicationId;

    // Parent verification directly via Warden desk
    const wardenVerifyRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app3Id}/verify-parent`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { method: 'Phone Call Confirmation', notes: 'Father confirmed over call.' },
    });
    assert(wardenVerifyRes.status === 200, 'Warden can verify parent consent directly via desk');

    // Head Warden tries to approve before Warden recommendation -> 400
    const prematureHeadApprove = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app3Id}/approve-head-warden`,
      headers: { Authorization: `Bearer ${tokenHeadWarden}` },
      body: { remarks: 'Premature' },
    });
    assert(prematureHeadApprove.status === 400, 'Head Warden approval rejected before Warden recommendation (HTTP 400)');

    // Warden approves App 3
    await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app3Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
    });

    // Head Warden approves App 3
    await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app3Id}/approve-head-warden`,
      headers: { Authorization: `Bearer ${tokenHeadWarden}` },
    });

    // Attempt to record return before exit -> 400
    const prematureReturnRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app3Id}/record-return`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
      body: { gate: 'Gate #1' },
    });
    assert(prematureReturnRes.status === 400, 'Recording return before exit is rejected with HTTP 400');

    // Attempt to reject completed App 1 -> 400
    const rejectCompletedRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app1Id}/reject`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { reason: 'Late rejection' },
    });
    assert(rejectCompletedRes.status === 400, 'Cannot reject completed leave cycle (HTTP 400)');

    // -------------------------------------------------------------------------
    // Test Group 8: Audit Timeline History Verification
    // -------------------------------------------------------------------------
    console.log('\nTest Group 8: Audit Timeline History Verification');

    const completedApp = await LeaveApplication.findOne({ applicationId: app1Id });
    const stages = completedApp.history.map((h) => h.stage);

    assert(stages.includes('Application Submitted'), 'History includes Application Submitted');
    assert(stages.includes('Parent Verification'), 'History includes Parent Verification');
    assert(stages.includes('Warden Approval'), 'History includes Warden Approval');
    assert(stages.includes('Head Warden Approval'), 'History includes Head Warden Approval');
    assert(stages.includes('Leave Pass Generated'), 'History includes Leave Pass Generated');
    assert(stages.includes('Exit Recorded'), 'History includes Exit Recorded');
    assert(stages.includes('Return Recorded'), 'History includes Return Recorded');
    assert(stages.includes('Completed'), 'History includes Completed');

    // -------------------------------------------------------------------------
    // Test Group 9: Authentication Enforcement on All Protected Routes
    // -------------------------------------------------------------------------
    console.log('\nTest Group 9: Authentication Enforcement');

    const noTokenGet = await dispatch(app, { method: 'GET', url: '/api/leaves' });
    assert(noTokenGet.status === 401, 'GET /api/leaves requires token (HTTP 401)');

    const noTokenPost = await dispatch(app, { method: 'POST', url: '/api/leaves', body: {} });
    assert(noTokenPost.status === 401, 'POST /api/leaves requires token (HTTP 401)');

    const noTokenValidate = await dispatch(app, { method: 'GET', url: '/api/leaves/validate-token/LP-123' });
    assert(noTokenValidate.status === 401, 'GET /api/leaves/validate-token requires token (HTTP 401)');

    // -------------------------------------------------------------------------
    // Test Group 10: Cryptographically Secure Token Generation
    // -------------------------------------------------------------------------
    console.log('\nTest Group 10: CSPRNG Token Format Verification');

    const appIdRegex = /^LA-\d{4}-[A-F0-9]{6}$/;
    const tokenRegex = /^LP-\d{4}-[A-F0-9]{8}$/;

    assert(appIdRegex.test(app1Id), `Application ID matches hex CSPRNG format LA-YYYY-XXXXXX (got: ${app1Id})`);
    assert(tokenRegex.test(generatedToken), `Leave token matches hex CSPRNG format LP-YYYY-XXXXXXXX (got: ${generatedToken})`);

    // Verify two tokens are distinct (basic unpredictability check)
    const token2 = LeaveApplication.generateLeaveToken();
    const token3 = LeaveApplication.generateLeaveToken();
    assert(token2 !== token3, 'Consecutive generated tokens are distinct (unpredictable)');
    assert(tokenRegex.test(token2), 'Freshly generated leave token matches hex format');

    const appId2 = LeaveApplication.generateApplicationId();
    const appId3 = LeaveApplication.generateApplicationId();
    assert(appId2 !== appId3, 'Consecutive application IDs are distinct (unpredictable)');
    assert(appIdRegex.test(appId2), 'Freshly generated application ID matches hex format');

    // -------------------------------------------------------------------------
    // Test Group 11: Token Expiration Enforcement
    // -------------------------------------------------------------------------
    console.log('\nTest Group 11: Token Expiration Enforcement');

    // Create a fresh application through the entire lifecycle to APPROVED state
    const app4CreateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Home Visit',
        startDate: '2026-11-01',
        endDate: '2026-11-03',
        destination: 'Agra',
        reason: 'Family function attendance during semester break.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    assert(app4CreateRes.status === 201, 'Group 11: Created application for expiry test');
    const app4Id = app4CreateRes.body.data.applicationId;

    // Advance through approval chain
    await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app4Id}/verify-parent`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { method: 'Phone Call Confirmation', notes: 'Confirmed.' },
    });
    await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app4Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { remarks: 'Attendance clear.' },
    });
    const app4HeadRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app4Id}/approve-head-warden`,
      headers: { Authorization: `Bearer ${tokenHeadWarden}` },
      body: { remarks: 'Approved.' },
    });
    assert(app4HeadRes.status === 200, 'Group 11: Application reached APPROVED state');
    const expiredToken = app4HeadRes.body.data.leaveToken;

    // Manually backdate tokenExpiresAt to simulate an expired token
    const app4Doc = await LeaveApplication.findOneAndUpdate(
      { applicationId: app4Id },
      { $set: { tokenExpiresAt: new Date(Date.now() - 1000) } },
      { new: true }
    );
    assert(app4Doc !== null, 'Group 11: tokenExpiresAt backdated successfully');

    // validate-token should report EXPIRED
    const expiredValidateRes = await dispatch(app, {
      method: 'GET',
      url: `/api/leaves/validate-token/${expiredToken}`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
    });
    assert(expiredValidateRes.status === 200, 'Expired token validate returns HTTP 200');
    assert(expiredValidateRes.body.data.status === 'EXPIRED', 'Expired token reports status EXPIRED');

    // record-exit should be rejected (400) when token has expired
    const expiredExitRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app4Id}/record-exit`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
      body: { gate: 'Gate #1' },
    });
    assert(expiredExitRes.status === 400, 'Expired token: record-exit rejected with HTTP 400');
    assert(
      expiredExitRes.body.message?.toLowerCase().includes('expir') ||
        expiredExitRes.body.error?.toLowerCase?.()?.includes('expir'),
      'Expired token: rejection message mentions expiration'
    );

    // -------------------------------------------------------------------------
    // Test Group 12: Warden Hostel Jurisdiction
    // -------------------------------------------------------------------------
    console.log('\nTest Group 12: Warden Hostel Jurisdiction Enforcement');

    // Create a warden assigned to a DIFFERENT hostel (Gargi Girls Hostel)
    const wardenGargi = await User.create({
      name: 'Priya Nair',
      email: 'warden.gargi@college.edu',
      passwordHash,
      role: 'warden',
      hostel: 'Gargi Girls Hostel',
      isActive: true,
    });
    const tokenWardenGargi = signToken(wardenGargi);

    // Create a fresh application for Aryabhata Boys Hostel student (student1)
    const app5CreateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Academic',
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        destination: 'Pune',
        reason: 'National level hackathon participation event scheduled.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    assert(app5CreateRes.status === 201, 'Group 12: Created Aryabhata application for jurisdiction test');
    const app5Id = app5CreateRes.body.data.applicationId;

    // Gargi warden tries GET /api/leaves/:id -> 403
    const gargiGetRes = await dispatch(app, {
      method: 'GET',
      url: `/api/leaves/${app5Id}`,
      headers: { Authorization: `Bearer ${tokenWardenGargi}` },
    });
    assert(gargiGetRes.status === 403, 'Gargi warden denied GET on Aryabhata application (HTTP 403)');

    // Gargi warden tries verify-parent -> 403
    const gargiVerifyRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app5Id}/verify-parent`,
      headers: { Authorization: `Bearer ${tokenWardenGargi}` },
      body: { method: 'Phone Call Confirmation' },
    });
    assert(gargiVerifyRes.status === 403, 'Gargi warden denied verify-parent on Aryabhata application (HTTP 403)');

    // Advance application to PARENT_VERIFIED using the correct Aryabhata warden
    await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app5Id}/verify-parent`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { method: 'Phone Call Confirmation', notes: 'Verified.' },
    });

    // Gargi warden tries approve-warden -> 403
    const gargiApproveWardenRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app5Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenWardenGargi}` },
      body: { remarks: 'Cross-hostel approval attempt' },
    });
    assert(gargiApproveWardenRes.status === 403, 'Gargi warden denied approve-warden on Aryabhata application (HTTP 403)');

    // Gargi warden tries reject -> 403
    const gargiRejectRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app5Id}/reject`,
      headers: { Authorization: `Bearer ${tokenWardenGargi}` },
      body: { reason: 'Cross hostel rejection attempt unauthorized' },
    });
    assert(gargiRejectRes.status === 403, 'Gargi warden denied reject on Aryabhata application (HTTP 403)');

    // Aryabhata warden succeeds on approve-warden
    const aryabhataApproveRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app5Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { remarks: 'Verified and approved.' },
    });
    assert(aryabhataApproveRes.status === 200, 'Aryabhata warden succeeds approve-warden (HTTP 200)');

    // -------------------------------------------------------------------------
    // Test Group 13: Atomic Concurrent Operation Simulation
    // -------------------------------------------------------------------------
    console.log('\nTest Group 13: Atomic Concurrent Operation Protection');

    // Create application for concurrency tests
    const app6CreateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Emergency',
        startDate: '2026-12-10',
        endDate: '2026-12-11',
        destination: 'Shimla',
        reason: 'Medical emergency requiring immediate hospital admission.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    assert(app6CreateRes.status === 201, 'Group 13: Created application for concurrency tests');
    const app6Id = app6CreateRes.body.data.applicationId;
    const app6Doc = await LeaveApplication.findOne({ applicationId: app6Id });

    // Simulate concurrent parent approvals: manually set parentVerifiedAt so the API call fails atomically
    await LeaveApplication.findOneAndUpdate(
      { _id: app6Doc._id },
      {
        $set: {
          status: 'Parent Verified',
          parentVerifiedAt: new Date(),
          parentVerificationMethod: 'Direct',
          parentVerifiedBy: 'Concurrent Test',
          parentVerificationNotes: 'Simulated concurrent approval',
        },
      }
    );
    // Now attempt a concurrent verify-parent via API -> should get 409 (already processed)
    const concurrentVerifyRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app6Id}/verify-parent`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { method: 'Phone Call Confirmation' },
    });
    assert(
      concurrentVerifyRes.status === 409 || concurrentVerifyRes.status === 400,
      'Concurrent verify-parent returns 409/400 conflict'
    );

    // Simulate concurrent warden approval
    const app7CreateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Home Visit',
        startDate: '2026-12-15',
        endDate: '2026-12-17',
        destination: 'Lucknow',
        reason: 'Holiday visit home during winter semester break vacation.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    const app7Id = app7CreateRes.body.data.applicationId;
    const app7Doc = await LeaveApplication.findOne({ applicationId: app7Id });
    // Advance to PARENT_VERIFIED
    await LeaveApplication.findOneAndUpdate(
      { _id: app7Doc._id },
      {
        $set: {
          status: 'Parent Verified',
          parentVerifiedAt: new Date(),
          parentVerificationMethod: 'Direct',
          parentVerifiedBy: 'Setup',
          parentVerificationNotes: 'Setup',
        },
      }
    );
    // Simulate "first" warden approval by directly setting wardenApprovedAt
    await LeaveApplication.findOneAndUpdate(
      { _id: app7Doc._id },
      {
        $set: {
          status: 'Pending Head Warden Approval',
          wardenApprovedAt: new Date(),
          wardenApprovedBy: 'Concurrent Warden',
          wardenRemarks: 'Concurrent',
        },
      }
    );
    // Now second concurrent attempt via API -> atomic update should return 409
    const concurrentWardenRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app7Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { remarks: 'Duplicate warden approval' },
    });
    assert(
      concurrentWardenRes.status === 409 || concurrentWardenRes.status === 400,
      'Concurrent warden approval returns 409/400 conflict'
    );

    // Simulate concurrent head warden approval
    await LeaveApplication.findOneAndUpdate(
      { _id: app7Doc._id },
      {
        $set: {
          status: 'Approved',
          headWardenApprovedAt: new Date(),
          headWardenApprovedBy: 'Concurrent HW',
          headWardenRemarks: 'Concurrent',
          leaveToken: LeaveApplication.generateLeaveToken(),
          tokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }
    );
    const concurrentHeadRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app7Id}/approve-head-warden`,
      headers: { Authorization: `Bearer ${tokenHeadWarden}` },
      body: { remarks: 'Duplicate head approval' },
    });
    assert(
      concurrentHeadRes.status === 409 || concurrentHeadRes.status === 400,
      'Concurrent head warden approval returns 409/400 conflict'
    );

    // Simulate concurrent exit recording
    await LeaveApplication.findOneAndUpdate(
      { _id: app7Doc._id },
      {
        $set: {
          status: 'Exit Recorded',
          exitRecordedAt: new Date(),
          exitGate: 'Gate #1',
          exitSecurityGuard: 'Concurrent Guard',
        },
      }
    );
    const concurrentExitRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app7Id}/record-exit`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
      body: { gate: 'Gate #2' },
    });
    assert(
      concurrentExitRes.status === 409 || concurrentExitRes.status === 400,
      'Concurrent exit recording returns 409/400 conflict'
    );

    // Simulate concurrent return recording
    await LeaveApplication.findOneAndUpdate(
      { _id: app7Doc._id },
      {
        $set: {
          status: 'Completed',
          returnRecordedAt: new Date(),
          returnGate: 'Gate #1',
          returnSecurityGuard: 'Concurrent Guard',
        },
      }
    );
    const concurrentReturnRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app7Id}/record-return`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
      body: { gate: 'Gate #2' },
    });
    assert(
      concurrentReturnRes.status === 409 || concurrentReturnRes.status === 400,
      'Concurrent return recording returns 409/400 conflict'
    );

    // -------------------------------------------------------------------------
    // Test Group 14: Token Validation PII Sanitization
    // -------------------------------------------------------------------------
    console.log('\nTest Group 14: Token Validation PII Sanitization for Security Terminals');

    // Use generatedToken from the completed App 1 — but App 1 is COMPLETED so status is ALREADY_USED.
    // We need an APPROVED application with a valid token to get a VALID response.
    // Use the App 3 from Group 7 — it's been approved and exited in prior groups, so let's make a fresh one.
    const app8CreateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Home Visit',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        destination: 'Mathura',
        reason: 'Annual family gathering celebration at ancestral home.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    assert(app8CreateRes.status === 201, 'Group 14: Created fresh application for PII sanitization test');
    const app8Id = app8CreateRes.body.data.applicationId;

    // Push through full lifecycle to APPROVED
    await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app8Id}/verify-parent`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { method: 'Phone Call Confirmation', notes: 'PII test: verified.' },
    });
    await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app8Id}/approve-warden`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { remarks: 'PII test: warden approved.' },
    });
    const app8HeadRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app8Id}/approve-head-warden`,
      headers: { Authorization: `Bearer ${tokenHeadWarden}` },
      body: { remarks: 'PII test: head warden approved.' },
    });
    assert(app8HeadRes.status === 200, 'Group 14: Application approved, leave token generated');
    const piiTestToken = app8HeadRes.body.data.leaveToken;

    // Call validate-token and inspect the sanitized response
    const piiValidateRes = await dispatch(app, {
      method: 'GET',
      url: `/api/leaves/validate-token/${piiTestToken}`,
      headers: { Authorization: `Bearer ${tokenSecurity}` },
    });
    assert(piiValidateRes.status === 200, 'Group 14: validate-token returns HTTP 200');
    assert(piiValidateRes.body.data.status === 'VALID', 'Group 14: Token is VALID for approved pass');

    const sanitized = piiValidateRes.body.data.application;

    // Sensitive fields MUST NOT be present
    assert(!Object.prototype.hasOwnProperty.call(sanitized, 'parentPhone'), 'parentPhone excluded from security terminal response');
    assert(!Object.prototype.hasOwnProperty.call(sanitized, 'parentName'), 'parentName excluded from security terminal response');
    assert(!Object.prototype.hasOwnProperty.call(sanitized, 'parentVerificationNotes'), 'parentVerificationNotes excluded from security terminal response');
    assert(!Object.prototype.hasOwnProperty.call(sanitized, 'wardenRemarks'), 'wardenRemarks excluded from security terminal response');
    assert(!Object.prototype.hasOwnProperty.call(sanitized, 'headWardenRemarks'), 'headWardenRemarks excluded from security terminal response');
    assert(!Object.prototype.hasOwnProperty.call(sanitized, 'rejectionReason'), 'rejectionReason excluded from security terminal response');
    assert(!Object.prototype.hasOwnProperty.call(sanitized, 'reason'), 'reason/notes excluded from security terminal response');

    // Required operational fields MUST be present
    assert(Object.prototype.hasOwnProperty.call(sanitized, 'studentName'), 'studentName present in security terminal response');
    assert(Object.prototype.hasOwnProperty.call(sanitized, 'hostel'), 'hostel present in security terminal response');
    assert(Object.prototype.hasOwnProperty.call(sanitized, 'leaveType'), 'leaveType present in security terminal response');
    assert(Object.prototype.hasOwnProperty.call(sanitized, 'destination'), 'destination present in security terminal response');
    assert(Object.prototype.hasOwnProperty.call(sanitized, 'startDate'), 'startDate present in security terminal response');
    assert(Object.prototype.hasOwnProperty.call(sanitized, 'endDate'), 'endDate present in security terminal response');
    assert(Object.prototype.hasOwnProperty.call(sanitized, 'status'), 'status present in security terminal response');
    assert(Object.prototype.hasOwnProperty.call(sanitized, 'leaveToken'), 'leaveToken present in security terminal response');

    // -------------------------------------------------------------------------
    // Test Group 15: Enhanced Validation Rules
    // -------------------------------------------------------------------------
    console.log('\nTest Group 15: Enhanced Input Validation');

    // 15.1 Invalid date format (slashes instead of dashes)
    const invalidDateFormatRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Home Visit',
        startDate: '2026/09/12',
        endDate: '2026/09/15',
        destination: 'Jaipur',
        reason: 'Valid length reason for the trip home visit.',
        parentName: 'Parent Name',
        parentPhone: '9876543210',
      },
    });
    assert(invalidDateFormatRes.status === 400, 'Invalid date format (slashes) returns HTTP 400');

    // 15.2 Same-day travel with departure time after expected return time
    const sameDayInvalidTimeRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Academic',
        startDate: '2026-09-20',
        startTime: '20:00',
        endDate: '2026-09-20',
        expectedReturnTime: '08:00',
        destination: 'Nearby campus facility',
        reason: 'Workshop attendance with early return same day.',
        parentName: 'Parent Name',
        parentPhone: '9876543210',
      },
    });
    assert(sameDayInvalidTimeRes.status === 400, 'Same-day travel with departure after return time returns HTTP 400');

    // 15.3 Rejection reason under 5 chars for warden rejection
    const app9CreateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Other',
        startDate: '2026-12-25',
        endDate: '2026-12-27',
        destination: 'Delhi',
        reason: 'Personal work requiring presence at home location.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    const app9Id = app9CreateRes.body.data.applicationId;

    const shortRejectWardenRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app9Id}/reject`,
      headers: { Authorization: `Bearer ${tokenWarden}` },
      body: { reason: 'No' },
    });
    assert(shortRejectWardenRes.status === 400, 'Warden rejection with reason < 5 chars returns HTTP 400');

    // 15.4 Rejection reason under 5 chars for parent rejection
    const app10CreateRes = await dispatch(app, {
      method: 'POST',
      url: '/api/leaves',
      headers: { Authorization: `Bearer ${tokenStudent1}` },
      body: {
        leaveType: 'Emergency',
        startDate: '2026-12-28',
        endDate: '2026-12-30',
        destination: 'Chandigarh',
        reason: 'Urgent family health emergency requiring immediate travel.',
        parentName: 'Suresh Sharma',
        parentPhone: '9812345678',
      },
    });
    const app10Id = app10CreateRes.body.data.applicationId;

    const shortRejectParentRes = await dispatch(app, {
      method: 'POST',
      url: `/api/leaves/${app10Id}/parent-respond`,
      headers: { Authorization: `Bearer ${tokenParentLinked}` },
      body: { decision: 'reject', remarks: 'Bad' },
    });
    assert(shortRejectParentRes.status === 400, 'Parent rejection with reason < 5 chars returns HTTP 400');

  } finally {
    // Drop test database so developer's environment is untouched
    try {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    } catch {}

    if (mongoInstance?.cleanup) {
      await mongoInstance.cleanup();
    }
  }

  console.log('\n================================================================');
  console.log(`Phase 2.3 Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('[Unhandled Test Error]:', err);
  process.exit(1);
});
