import mongoose from 'mongoose';
import crypto from 'crypto';
import app from './src/app.js';
import User from './src/models/User.js';
import LeaveApplication from './src/models/LeaveApplication.js';
import QrPass from './src/models/QrPass.js';
import { generatePass } from './src/services/qrPass.service.js';
import * as qrController from './src/controllers/qr.controller.js';

// Test harness environment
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

// Minimal request dispatcher (same as in parent test)
import { Readable, EventEmitter } from 'stream';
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

import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

async function ensureMongoInstance() {
  const replSet = await MongoMemoryReplSet.create({ replSet: { storageEngine: 'wiredTiger' } });
  return { uri: replSet.getUri(), cleanup: async () => { await replSet.stop(); } };
}

async function runTests() {
  let mongoInstance;
  try {
    mongoInstance = await ensureMongoInstance();
    await mongoose.connect(mongoInstance.uri, { autoIndex: true, serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.deleteMany({}), LeaveApplication.deleteMany({}), QrPass.deleteMany({})]);
  } catch (err) {
    console.error('Setup error:', err);
    process.exit(1);
  }

  // Create student user
  const passwordHash = await User.hashPassword('TestPass123!');
  const student = await User.create({
    name: 'Student QR',
    email: 'studentqr@example.com',
    passwordHash,
    role: 'student',
    rollNumber: '22BCEQR01',
    hostel: 'HostelA',
    roomNo: 'A-101',
    isActive: true,
  });

  const token = await generatePass(student._id);
  const jwtToken = jwt.sign({ sub: student._id.toString(), role: 'student' }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

  // ---------- EXIT rollback test ----------
  qrController.__injectFailure = async () => { throw new Error('Injected EXIT failure'); };
  const exitResp = await dispatch(app, {
    method: 'POST',
    url: '/api/qr/scan',
    headers: { Authorization: `Bearer ${jwtToken}` },
    body: { token, gate: 'GateA' },
  });
  assert(exitResp.status === 500, 'EXIT rollback returns 500');

  const appAfterExit = await LeaveApplication.findOne({ _id: student._id }); // will be null, need to fetch by applicationId
  const leaveApp = await LeaveApplication.findOne({ student: student._id });
  assert(leaveApp && leaveApp.exitRecordedAt == null, 'EXIT field remains null after rollback');
  assert(leaveApp && leaveApp.status === 'Approved', 'Application status unchanged after EXIT rollback');
  const passAfterExit = await QrPass.findOne({ tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
  assert(passAfterExit && passAfterExit.revokedAt == null, 'QR pass remains active after EXIT rollback');

  // Perform successful EXIT to set state for RETURN test
  qrController.__injectFailure = null;
  const exitSuccess = await dispatch(app, {
    method: 'POST',
    url: '/api/qr/scan',
    headers: { Authorization: `Bearer ${jwtToken}` },
    body: { token, gate: 'GateA' },
  });
  assert(exitSuccess.status === 200 && exitSuccess.body.action === 'EXIT_RECORDED', 'Successful EXIT scan');

  // ---------- RETURN rollback test ----------
  qrController.__injectFailure = async () => { throw new Error('Injected RETURN failure'); };
  const returnResp = await dispatch(app, {
    method: 'POST',
    url: '/api/qr/scan',
    headers: { Authorization: `Bearer ${jwtToken}` },
    body: { token, gate: 'GateB' },
  });
  assert(returnResp.status === 500, 'RETURN rollback returns 500');

  const leaveAppAfterReturn = await LeaveApplication.findOne({ _id: leaveApp._id });
  assert(leaveAppAfterReturn && leaveAppAfterReturn.returnRecordedAt == null, 'Return fields remain null after rollback');
  assert(leaveAppAfterReturn && leaveAppAfterReturn.status === LEAVE_STATUSES.EXIT_RECORDED, 'Status remains EXIT_RECORDED after RETURN rollback');
  const passAfterReturn = await QrPass.findOne({ tokenHash: crypto.createHash('sha256').update(token).digest('hex') });
  assert(passAfterReturn && passAfterReturn.revokedAt == null, 'QR pass not revoked after RETURN rollback');

  // Cleanup
  await mongoose.disconnect();
  if (mongoInstance && mongoInstance.cleanup) await mongoInstance.cleanup();

  console.log('\nTest Summary:', passed, 'passed,', failed, 'failed');
  process.exit(failed === 0 ? 0 : 1);
}

runTests();

