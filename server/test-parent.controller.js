import mongoose from 'mongoose';
import { Readable } from 'stream';
import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import fs from 'fs';
import net from 'net';
import jwt from 'jsonwebtoken';
import app from './src/app.js';
import User from './src/models/User.js';
import LeaveApplication from './src/models/LeaveApplication.js';
import OtpChallenge from './src/models/OtpChallenge.js';
import { createChallenge, resendOtp } from './src/services/otp.service.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_iiitu_leavepass_super_secure_random_key_min_32';
process.env.JWT_EXPIRES_IN = '1d';
process.env.OTP_DELIVERY_KEY = Buffer.alloc(32, 0x42).toString('base64');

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

function dispatch(expressApp, { method = 'GET', url = '/', headers = {}, body = null }) {
  return new Promise((resolve) => {
    const rawBody = body !== null ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const bodyBuffer = rawBody ? Buffer.from(rawBody) : Buffer.alloc(0);
    const req = Readable.from(rawBody ? [bodyBuffer] : []);
    req.method = method.toUpperCase();
    req.url = url;
    req.headers = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    if (rawBody && !req.headers['content-type']) req.headers['content-type'] = 'application/json';
    if (rawBody) req.headers['content-length'] = String(bodyBuffer.length);
    let statusCode = 200;
    const resHeaders = {};
    let resBody = '';
    const res = new EventEmitter();
    res.statusCode = 200;
    res.setHeader = (k, v) => { resHeaders[k.toLowerCase()] = v; };
    res.getHeader = (k) => resHeaders[k.toLowerCase()];
    res.status = (code) => { res.statusCode = code; statusCode = code; return res; };
    res.json = (data) => { res.setHeader('content-type', 'application/json'); resBody = JSON.stringify(data); res.emit('finish'); resolve({ status: statusCode, body: JSON.parse(resBody), headers: resHeaders }); };
    res.send = (data) => { resBody = data; res.emit('finish'); resolve({ status: statusCode, body: data, headers: resHeaders }); };
    res.end = (chunk) => { if (chunk) resBody += chunk; res.emit('finish'); try { resolve({ status: statusCode, body: JSON.parse(resBody), headers: resHeaders }); } catch { resolve({ status: statusCode, body: resBody, headers: resHeaders }); } };
    expressApp(req, res);
  });
}

function checkPort(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.on('connect', () => { socket.destroy(); resolve(true); });
    socket.on('timeout', () => { socket.destroy(); resolve(false); });
    socket.on('error', () => { resolve(false); });
    socket.connect(port, host);
  });
}

async function ensureMongoInstance() {
  const is27017Open = await checkPort(27017);
  if (is27017Open) {
    return { uri: 'mongodb://127.0.0.1:27017/parent_controller_test', cleanup: async () => {} };
  }
  const testDbDir = `/tmp/parent_test_db_${Date.now()}`;
  fs.mkdirSync(testDbDir, { recursive: true });
  const mongodPath = fs.existsSync('/usr/local/mongodb/bin/mongod') ? '/usr/local/mongodb/bin/mongod' : 'mongod';
  const child = spawn(mongodPath, ['--dbpath', testDbDir, '--port', '27019', '--bind_ip', '127.0.0.1'], { stdio: 'pipe' });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('Mongo start timeout')); }, 8000);
    child.stdout.on('data', (d) => { if (d.toString().includes('Waiting for connections')) { clearTimeout(timeout); resolve(); } });
    child.on('error', (err) => { clearTimeout(timeout); reject(err); });
  });
  return {
    uri: 'mongodb://127.0.0.1:27019/parent_controller_test',
    cleanup: async () => new Promise((resolve) => { child.on('exit', () => { try { fs.rmSync(testDbDir, { recursive: true, force: true }); } catch {} resolve(); }); child.kill('SIGINT'); }),
  };
}

async function runTestSuite() {
  console.log('================================================================');
  console.log(' IIITU LeavePass — Phase 3.3: Parent Controller Security Test');
  console.log('================================================================\n');

  let mongoInstance;
  try {
    mongoInstance = await ensureMongoInstance();
    console.log('[Test Env] Using DB:', mongoInstance.uri);
    await mongoose.connect(mongoInstance.uri, { autoIndex: true, serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.deleteMany({}), LeaveApplication.deleteMany({}), OtpChallenge.deleteMany({})]);

    // Create users
    const passwordHash = await User.hashPassword('TestPass123!');
    const student = await User.create({ name: 'Student One', email: 'student1@college.edu', passwordHash, role: 'student', rollNumber: '22BCE1001', department: 'CS', semester: 5, hostel: 'HostelA', roomNo: 'A-101', phone: '9000000001', isActive: true });
    const parent = await User.create({ name: 'Parent One', email: 'parent1@college.edu', passwordHash, role: 'parent', relationship: 'Father', parentStudentIds: [student._id], phone: '9000000002', isActive: true });
    const otherParent = await User.create({ name: 'Parent Two', email: 'parent2@college.edu', passwordHash, role: 'parent', relationship: 'Mother', parentStudentIds: [], phone: '9000000003', isActive: true });

    // Create leave application in PENDING_PARENT
    const application = await LeaveApplication.create({
      applicationId: LeaveApplication.generateApplicationId(),
      student: student._id,
      studentId: student.rollNumber,
      studentName: student.name,
      hostel: student.hostel,
      room: student.roomNo,
      leaveType: 'Home Visit',
      startDate: '2026-12-01',
      endDate: '2026-12-02',
      destination: 'Home',
      reason: 'Family emergency',
      parentName: parent.name,
      parentPhone: parent.phone,
      status: 'Pending Parent Verification',
      submittedAt: new Date(),
    });

    // Generate OTP challenge
    const challenge = await createChallenge(parent._id, application._id);

    // 1. Unauthenticated request should 401
    const unauth = await dispatch(app, { method: 'GET', url: '/api/parent/verification-requests' });
    assert(unauth.status === 401, 'Unauthenticated list request returns 401');

    // Generate tokens
    const parentToken = jwt.sign({ sub: parent._id.toString(), role: 'parent' }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });
    const studentToken = jwt.sign({ sub: student._id.toString(), role: 'student' }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });
    const otherParentToken = jwt.sign({ sub: otherParent._id.toString(), role: 'parent' }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

    // 2. Non-parent role (student) should be 403
    const studentAccess = await dispatch(app, { method: 'GET', url: '/api/parent/verification-requests', headers: { Authorization: `Bearer ${studentToken}` } });
    assert(studentAccess.status === 403, 'Student access to parent endpoint returns 403');

    // 3. Parent listing returns the pending request
    const listRes = await dispatch(app, { method: 'GET', url: '/api/parent/verification-requests', headers: { Authorization: `Bearer ${parentToken}` } });
    assert(listRes.status === 200 && Array.isArray(listRes.body.data) && listRes.body.data.length === 1, 'Parent list returns one pending request');

    // 4. OTP retrieval
    const otpRes = await dispatch(app, { method: 'GET', url: `/api/parent/verification-requests/${application._id}/otp`, headers: { Authorization: `Bearer ${parentToken}` } });
    assert(otpRes.status === 200 && typeof otpRes.body.otp === 'string' && otpRes.body.otp.length === 6, 'OTP retrieval returns 6‑digit OTP');
    const firstOtp = otpRes.body.otp;

    // 5. Repeated OTP retrieval returns same OTP
    const otpRes2 = await dispatch(app, { method: 'GET', url: `/api/parent/verification-requests/${application._id}/otp`, headers: { Authorization: `Bearer ${parentToken}` } });
    assert(otpRes2.body.otp === firstOtp, 'Repeated OTP retrieval returns same value');

    // 6. Cross‑parent access should be forbidden (while application is Pending Parent Verification)
    const crossAccess = await dispatch(app, { method: 'GET', url: `/api/parent/verification-requests/${application._id}/otp`, headers: { Authorization: `Bearer ${otherParentToken}` } });
    assert(crossAccess.status === 403, 'Other parent cannot access OTP of unrelated application');

    // 7. Wrong OTP verification
    const wrongVerify = await dispatch(app, { method: 'POST', url: `/api/parent/verification-requests/${application._id}/verify-otp`, headers: { Authorization: `Bearer ${parentToken}` }, body: { otp: '000000' } });
    assert(wrongVerify.status === 400, 'Wrong OTP verification returns 400');

    // 8. Correct OTP verification
    const correctVerify = await dispatch(app, { method: 'POST', url: `/api/parent/verification-requests/${application._id}/verify-otp`, headers: { Authorization: `Bearer ${parentToken}` }, body: { otp: firstOtp } });
    assert(correctVerify.status === 200 && correctVerify.body.data.status === 'Parent Verified', 'Correct OTP verification updates status');

    // 9. OTP reuse should fail (challenge is used)
    const reuseAttempt = await dispatch(app, { method: 'POST', url: `/api/parent/verification-requests/${application._id}/verify-otp`, headers: { Authorization: `Bearer ${parentToken}` }, body: { otp: firstOtp } });
    assert(reuseAttempt.status === 400, 'Reusing OTP after verification fails');

    // 10. Cooldown enforcement on resend
    // Create a fresh application for cooldown test
    const app2 = await LeaveApplication.create({
      applicationId: LeaveApplication.generateApplicationId(),
      student: student._id,
      studentId: student.rollNumber,
      studentName: student.name,
      hostel: student.hostel,
      room: student.roomNo,
      leaveType: 'Home Visit',
      startDate: '2026-12-05',
      endDate: '2026-12-06',
      destination: 'Home',
      reason: 'Family emergency',
      parentName: parent.name,
      parentPhone: parent.phone,
      status: 'Pending Parent Verification',
      submittedAt: new Date(),
    });
    const chal2 = await createChallenge(parent._id, app2._id);
    // Simulate 60s cooldown having elapsed for the initial challenge so first resend is eligible
    await OtpChallenge.updateOne({ _id: chal2.challengeId }, { $set: { resendAllowedAt: new Date(Date.now() - 1000) } });
    const firstResend = await dispatch(app, { method: 'POST', url: `/api/parent/verification-requests/${app2._id}/resend-otp`, headers: { Authorization: `Bearer ${parentToken}` } });
    assert(firstResend.status === 200, 'First resend succeeds');
    const secondResend = await dispatch(app, { method: 'POST', url: `/api/parent/verification-requests/${app2._id}/resend-otp`, headers: { Authorization: `Bearer ${parentToken}` } });
    assert(secondResend.status === 429, 'Resend within cooldown returns 429');

    // 11. Concurrent verification attempts (race condition)
    const app3 = await LeaveApplication.create({
      applicationId: LeaveApplication.generateApplicationId(),
      student: student._id,
      studentId: student.rollNumber,
      studentName: student.name,
      hostel: student.hostel,
      room: student.roomNo,
      leaveType: 'Home Visit',
      startDate: '2026-12-10',
      endDate: '2026-12-11',
      destination: 'Home',
      reason: 'Family emergency',
      parentName: parent.name,
      parentPhone: parent.phone,
      status: 'Pending Parent Verification',
      submittedAt: new Date(),
    });
    const chal3 = await createChallenge(parent._id, app3._id);
    const otp3 = await dispatch(app, { method: 'GET', url: `/api/parent/verification-requests/${app3._id}/otp`, headers: { Authorization: `Bearer ${parentToken}` } });
    const concurrentA = dispatch(app, { method: 'POST', url: `/api/parent/verification-requests/${app3._id}/verify-otp`, headers: { Authorization: `Bearer ${parentToken}` }, body: { otp: otp3.body.otp } });
    const concurrentB = dispatch(app, { method: 'POST', url: `/api/parent/verification-requests/${app3._id}/verify-otp`, headers: { Authorization: `Bearer ${parentToken}` }, body: { otp: otp3.body.otp } });
    const [resA, resB] = await Promise.all([concurrentA, concurrentB]);
    const successCount = [resA, resB].filter(r => r.status === 200).length;
    const failCount = [resA, resB].filter(r => r.status === 400).length;
    assert(successCount === 1 && failCount === 1, 'Concurrent verification: only one succeeds');

  } finally {
    try { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); } catch {}
    if (mongoInstance?.cleanup) await mongoInstance.cleanup();
  }

  console.log('\n================================================================');
  console.log(`Parent Controller Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('================================================================\n');
  if (failed > 0) process.exit(1);
}

runTestSuite().catch((err) => { console.error('Unhandled error in tests:', err); process.exit(1); });

