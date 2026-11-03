import mongoose from 'mongoose';
import { Readable } from 'stream';
import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import fs from 'fs';
import net from 'net';
import app from './src/app.js';
import User from './src/models/User.js';
import LeaveApplication from './src/models/LeaveApplication.js';
import OtpChallenge from './src/models/OtpChallenge.js';

// Basic test harness similar to existing test files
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
    return { uri: 'mongodb://127.0.0.1:27017/iiitu_leavepass_test_otp', cleanup: async () => {} };
  }
  const testDbDir = `/tmp/iiitu_otp_test_db_${Date.now()}`;
  fs.mkdirSync(testDbDir, { recursive: true });
  const mongodPath = fs.existsSync('/usr/local/mongodb/bin/mongod') ? '/usr/local/mongodb/bin/mongod' : 'mongod';
  const child = spawn(mongodPath, ['--dbpath', testDbDir, '--port', '27019', '--bind_ip', '127.0.0.1'], { stdio: 'pipe' });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('Timed out waiting for mongod 27019')); }, 7000);
    child.stdout.on('data', (d) => { if (d.toString().includes('Waiting for connections')) { clearTimeout(timeout); resolve(); } });
    child.on('error', (err) => { clearTimeout(timeout); reject(err); });
  });
  return {
    uri: 'mongodb://127.0.0.1:27019/iiitu_leavepass_test_otp',
    cleanup: async () => {
      return new Promise((resolve) => {
        child.on('exit', () => { try { fs.rmSync(testDbDir, { recursive: true, force: true }); } catch {} resolve(); });
        child.kill('SIGINT');
      });
    },
  };
}

async function run() {
  let mongoInstance;
  try {
    mongoInstance = await ensureMongoInstance();
    await mongoose.connect(mongoInstance.uri, { autoIndex: true, serverSelectionTimeoutMS: 5000 });
    await User.deleteMany({});
    await LeaveApplication.deleteMany({});
    await OtpChallenge.deleteMany({});
  } catch (err) {
    console.error('Setup error:', err);
    process.exit(1);
  }

  try {
    const passwordHash = await User.hashPassword('Test123!');
    // Create student and parent
    const student = await User.create({ name: 'Student', email: 'stud@example.com', passwordHash, role: 'student', rollNumber: '22BCE9999', hostel: 'Hostel', roomNo: 'A-101', isActive: true });
    const parent = await User.create({ name: 'Parent', email: 'parent@example.com', passwordHash, role: 'parent', relationship: 'Father', parentStudentIds: [student._id], isActive: true });
    // Minimal leave application (required fields)
    const leaveApp = await LeaveApplication.create({
      applicationId: 'APP123456',
      student: student._id,
      studentId: student.rollNumber,
      studentName: student.name,
      hostel: student.hostel,
      room: student.roomNo,
      leaveType: 'Medical',
      startDate: '2026-12-01',
      endDate: '2026-12-02',
      destination: 'Home',
      reason: 'Medical treatment needed',
      parentName: parent.name,
      parentPhone: parent.phone || '9876543210',
    });

    // Valid OtpChallenge creation
    const challenge = await OtpChallenge.create({
      parentId: parent._id,
      studentId: student._id,
      applicationId: leaveApp._id,
      otpHash: 'hashedOtp',
      salt: 'randomSalt',
      encryptedDelivery: 'encryptedPayload',
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      resendAllowedAt: new Date(Date.now() + 60 * 1000),
    });
    assert(challenge.attempts === 0, 'Default attempts is 0');
    assert(challenge.used === false, 'Default used flag is false');
    assert(typeof challenge.id === 'string', 'Document has id string');

    // Validation: missing required field should error
    let threw = false;
    try {
      await OtpChallenge.create({
        parentId: parent._id,
        studentId: student._id,
        applicationId: leaveApp._id,
        // otpHash omitted
        salt: 's',
        encryptedDelivery: 'e',
        expiresAt: new Date(),
        resendAllowedAt: new Date(),
      });
    } catch (e) {
      threw = true;
    }
    assert(threw, 'Validation error thrown when otpHash missing');

    // Index verification
    const indexes = OtpChallenge.schema.indexes();
    const hasTTL = indexes.some((idx) => idx[0].expiresAt && idx[1].expireAfterSeconds === 0);
    const hasCompound = indexes.some((idx) => idx[0].parentId && idx[0].applicationId);
    assert(hasTTL, 'TTL index on expiresAt exists');
    assert(hasCompound, 'Compound index on parentId+applicationId exists');
  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
    if (mongoInstance && mongoInstance.cleanup) await mongoInstance.cleanup();
    console.log('\nTest Summary:', passed, 'passed,', failed, 'failed');
    process.exit(failed === 0 ? 0 : 1);
  }
}

run();

