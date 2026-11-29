import mongoose from 'mongoose';
import crypto from 'crypto';
import { Readable } from 'stream';
import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import fs from 'fs';
import net from 'net';
import User from './src/models/User.js';
import LeaveApplication from './src/models/LeaveApplication.js';
import OtpChallenge from './src/models/OtpChallenge.js';
import { createChallenge, getPlainOtp, verifyOtp, resendOtp } from './src/services/otp.service.js';

// Test harness utilities (similar to existing test files)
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
    // Use a distinct test DB on the same port to avoid colliding with dev DB
    return { uri: 'mongodb://127.0.0.1:27017/iiitu_leavepass_test_otpservice', cleanup: async () => {} };
  }
  const testDbDir = `/tmp/iiitu_otpservice_test_db_${Date.now()}`;
  fs.mkdirSync(testDbDir, { recursive: true });
  const mongodPath = fs.existsSync('/usr/local/mongodb/bin/mongod') ? '/usr/local/mongodb/bin/mongod' : 'mongod';
  const child = spawn(mongodPath, ['--dbpath', testDbDir, '--port', '27019', '--bind_ip', '127.0.0.1'], { stdio: 'pipe' });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('Timed out waiting for mongod 27019')); }, 7000);
    child.stdout.on('data', (d) => { if (d.toString().includes('Waiting for connections')) { clearTimeout(timeout); resolve(); } });
    child.on('error', (err) => { clearTimeout(timeout); reject(err); });
  });
  return {
    uri: 'mongodb://127.0.0.1:27019/iiitu_leavepass_test_otpservice',
    cleanup: async () => {
      return new Promise((resolve) => {
        child.on('exit', () => { try { fs.rmSync(testDbDir, { recursive: true, force: true }); } catch {} resolve(); });
        child.kill('SIGINT');
      });
    },
  };
}

async function runTests() {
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

  // Prepare master key for OTP delivery
  process.env.OTP_DELIVERY_KEY = crypto.randomBytes(32).toString('base64');

  // Create student and parent linked
  const passwordHash = await User.hashPassword('TestPass123!');
  const student = await User.create({
    name: 'Student One',
    email: 'student1@example.com',
    passwordHash,
    role: 'student',
    rollNumber: '22BCE1234',
    hostel: 'HostelA',
    roomNo: 'A-101',
    isActive: true,
  });
  const parent = await User.create({
    name: 'Parent One',
    email: 'parent1@example.com',
    passwordHash,
    role: 'parent',
    relationship: 'Father',
    parentStudentIds: [student._id],
    isActive: true,
  });
  // Create leave application for the student
  const leaveApp = await LeaveApplication.create({
    applicationId: 'APPTEST001',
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
    parentPhone: '9876543210',
  });

  // --- Test 1: createChallenge creates a valid challenge ---
  const { challengeId, expiresAt } = await createChallenge(parent._id, leaveApp._id);
  assert(typeof challengeId === 'string', 'createChallenge returns challengeId string');
  const challenge = await OtpChallenge.findById(challengeId);
  assert(challenge !== null, 'Challenge persisted in DB');
  assert(challenge.attempts === 0, 'Default attempts is 0');
  assert(challenge.used === false, 'Default used flag is false');
  assert(challenge.otpHash && challenge.salt && challenge.encryptedDelivery, 'OTP fields stored');

  // --- Test 2: getPlainOtp retrieves same OTP without altering state ---
  const otpPlain1 = await getPlainOtp(parent._id, leaveApp._id);
  const otpPlain2 = await getPlainOtp(parent._id, leaveApp._id);
  assert(otpPlain1 === otpPlain2, 'Repeated getPlainOtp returns identical OTP');
  const fetchedAgain = await OtpChallenge.findById(challengeId);
  assert(fetchedAgain.attempts === 0, 'Attempts remain 0 after retrieval');

  // --- Test 3: verifyOtp with correct OTP succeeds and marks used ---
  const verifySuccess = await verifyOtp(parent._id, leaveApp._id, otpPlain1);
  assert(verifySuccess.success === true, 'Correct OTP verification succeeds');
  const usedChallenge = await OtpChallenge.findById(challengeId);
  assert(usedChallenge.used === true, 'Challenge marked as used after successful verification');

  // --- Test 4: verifyOtp on already used challenge should error ---
  let threw = false;
  try {
    await verifyOtp(parent._id, leaveApp._id, otpPlain1);
  } catch (e) {
    threw = true;
  }
  assert(threw, 'Verification on used challenge throws error');

  // --- Test 5: Incorrect OTP increments attempts and respects limit ---
  // Create fresh challenge for this test
  const fresh = await createChallenge(parent._id, leaveApp._id);
  const freshChallenge = await OtpChallenge.findById(fresh.challengeId);
  const wrongOtp = '000000'; // ensure different
  for (let i = 1; i <= 5; i++) {
    const result = await verifyOtp(parent._id, leaveApp._id, wrongOtp);
    if (i < 5) {
      assert(result.success === false && result.attemptsRemaining === 5 - i, `Attempt ${i} increments correctly`);
    } else {
      // 5th attempt should trigger max attempts exceeded
      assert(result.success === false, 'Fifth wrong attempt still returns false');
      // After this, challenge should be marked used/invalid
      const after = await OtpChallenge.findById(fresh.challengeId);
      assert(after.used === true, 'Challenge marked used after max attempts');
    }
  }

  // --- Test 6: Resend OTP respects cooldown ---
  // Create a new challenge, then attempt immediate resend (should fail)
  const ch1 = await createChallenge(parent._id, leaveApp._id);
  let cooldownError = false;
  try {
    await resendOtp(parent._id, leaveApp._id);
  } catch (e) {
    cooldownError = true;
  }
  assert(cooldownError, 'Resend before cooldown throws error');

  // Fast‑forward cooldown by updating the latest challenge's resendAllowedAt to past
  await OtpChallenge.updateOne({ _id: ch1.challengeId }, { $set: { resendAllowedAt: new Date(Date.now() - 60000) } });
  const resendResult = await resendOtp(parent._id, leaveApp._id);
  assert(resendResult.challengeId !== ch1.challengeId, 'Resend creates new challenge');
  const oldChallenge = await OtpChallenge.findById(ch1.challengeId);
  assert(oldChallenge.used === true, 'Old challenge invalidated after resend');

  // --- Test 7: Invalid parent‑student relationship throws error ---
  // Create unrelated student
  const otherStudent = await User.create({
    name: 'Other Student',
    email: 'other@student.com',
    passwordHash,
    role: 'student',
    rollNumber: '22BCE9999',
    isActive: true,
  });
  const otherApp = await LeaveApplication.create({
    applicationId: 'APPOTHER001',
    student: otherStudent._id,
    studentId: otherStudent.rollNumber,
    studentName: otherStudent.name,
    hostel: 'HostelB',
    room: 'B-202',
    leaveType: 'Medical',
    startDate: '2026-12-05',
    endDate: '2026-12-06',
    destination: 'Home',
    reason: 'Medical checkup at home',
    parentName: parent.name,
    parentPhone: '9876543210',
  });
  let relError = false;
  try {
    await createChallenge(parent._id, otherApp._id);
  } catch (e) {
    relError = true;
  }
  assert(relError, 'Creating challenge for unrelated student fails');

  // --- Test 8: Missing OTP_DELIVERY_KEY causes configuration error ---
  const savedKey = process.env.OTP_DELIVERY_KEY;
  delete process.env.OTP_DELIVERY_KEY;
  let keyError = false;
  try {
    await createChallenge(parent._id, leaveApp._id);
  } catch (e) {
    keyError = true;
  }
  assert(keyError, 'Missing OTP_DELIVERY_KEY throws error');
  process.env.OTP_DELIVERY_KEY = savedKey; // restore for cleanup

  // Cleanup
  await mongoose.disconnect();
  if (mongoInstance && mongoInstance.cleanup) await mongoInstance.cleanup();
  console.log('\nTest Summary:', passed, 'passed,', failed, 'failed');
  process.exit(failed === 0 ? 0 : 1);
}

runTests();
