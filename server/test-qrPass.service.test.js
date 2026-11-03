import mongoose from 'mongoose';
import crypto from 'crypto';
import { spawn } from 'child_process';
import fs from 'fs';
import { generatePass, validateToken, revokePass, replacePass } from './src/services/qrPass.service.js';
import User from './src/models/User.js';
import LeaveApplication from './src/models/LeaveApplication.js';
import QrPass from './src/models/QrPass.js';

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

/**
 * Start a temporary mongod instance on a dedicated port (27020) and return connection details.
 * The process is cleaned up after tests complete.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';

/**
 * Start an in‑memory replica set for transactions support.
 */
async function ensureMongoInstance() {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { storageEngine: 'wiredTiger' },
  });
  const uri = replSet.getUri();
  return {
    uri,
    cleanup: async () => {
      await replSet.stop();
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
    await QrPass.deleteMany({});
  } catch (err) {
    console.error('Setup error:', err);
    process.exit(1);
  }

  // Create a student user and an approved leave application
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

  const leaveApp = await LeaveApplication.create({
    applicationId: 'APPQR001',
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
    parentName: 'Test Parent',
    parentPhone: '9876543210',
    status: 'Approved',
  });

  // Test 1: generate pass for approved application
  const token = await generatePass(leaveApp._id);
  assert(typeof token === 'string' && token.length > 0, 'generatePass returns a plaintext token');
  const storedPass = await QrPass.findOne({});
  assert(storedPass && storedPass.tokenHash && !('plainToken' in storedPass), 'Only tokenHash persisted');

  // Test 2: validate token successfully
  const validatedApp = await validateToken(token);
  assert(validatedApp && validatedApp._id.toString() === leaveApp._id.toString(), 'validateToken returns correct application');

  // Test 3: invalid token rejection
  let invalid = false;
  try { await validateToken('invalidtoken'); } catch (e) { invalid = true; }
  assert(invalid, 'validateToken rejects unknown token');

  // Test 4: expiration handling (manual expire)
  await QrPass.updateOne({ _id: storedPass._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  let expired = false;
  try { await validateToken(token); } catch (e) { expired = true; }
  assert(expired, 'validateToken rejects expired token');

  // Test 5: revocation handling
  const freshToken = await generatePass(leaveApp._id);
  const freshPass = await QrPass.findOne({ tokenHash: crypto.createHash('sha256').update(freshToken).digest('hex') });
  await revokePass(freshPass._id);
  let revoked = false;
  try { await validateToken(freshToken); } catch (e) { revoked = true; }
  assert(revoked, 'validateToken rejects revoked token');

  // Test 6: replacePass revokes old and creates new token
  const tokenA = await generatePass(leaveApp._id);
  const tokenB = await replacePass(leaveApp._id);
  assert(tokenA !== tokenB, 'replacePass returns a different token');
  let oldInvalid = false;
  try { await validateToken(tokenA); } catch (e) { oldInvalid = true; }
  assert(oldInvalid, 'old token invalid after replacePass');
  const appAfterReplace = await validateToken(tokenB);
  assert(appAfterReplace && appAfterReplace._id.toString() === leaveApp._id.toString(), 'new token valid after replacePass');

  // Test 7: pending application cannot generate QR pass
  const pendingApp = await LeaveApplication.create({
    applicationId: 'APPPENDING',
    student: student._id,
    studentId: student.rollNumber,
    studentName: student.name,
    hostel: student.hostel,
    room: student.roomNo,
    leaveType: 'Medical',
    startDate: '2026-12-10',
    endDate: '2026-12-11',
    destination: 'Home',
    reason: 'Pending approval',
    parentName: 'Test Parent',
    parentPhone: '9876543210',
    status: 'Pending Parent Verification',
  });
  let pendingError = false;
  try { await generatePass(pendingApp._id); } catch (e) { pendingError = true; }
  assert(pendingError, 'generatePass throws on pending application');

  // Test 8: expired pass can be replaced before TTL cleanup
  const expiringToken = await generatePass(leaveApp._id);
  const passDoc = await QrPass.findOne({ tokenHash: crypto.createHash('sha256').update(expiringToken).digest('hex') });
  await QrPass.updateOne({ _id: passDoc._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  const newToken = await replacePass(leaveApp._id);
  assert(newToken !== expiringToken, 'replacePass works on expired pass');

  // Test 9: concurrent replacement attempts leave at most one active pass
  const p1 = replacePass(leaveApp._id);
  const p2 = replacePass(leaveApp._id);
  // Run both and ignore duplicate-key errors; we only care that at most one active pass remains.
  try { await Promise.all([p1, p2]); } catch (e) { /* ignore */ }
  const activeCount = await QrPass.countDocuments({ application: leaveApp._id, revokedAt: null, expiresAt: { $gt: new Date() } });
  assert(activeCount === 1, 'Only one active pass remains after concurrent replace');

  // Test 10: concurrent generatePass attempts (should also result in a single active pass)
  // Create an initial pass to have a baseline active pass
  const tokenC = await generatePass(leaveApp._id);
  const initialPassC = await QrPass.findOne({ tokenHash: crypto.createHash('sha256').update(tokenC).digest('hex') });
  // Run two concurrent generatePass calls (duplicate-key may not be thrown due to revocation order)
  const g1 = generatePass(leaveApp._id);
  const g2 = generatePass(leaveApp._id);
  // Wait for both; we don't expect an error, just ensure final state is correct
  await Promise.all([g1, g2]);
  const activeAfterGen = await QrPass.countDocuments({ application: leaveApp._id, revokedAt: null, expiresAt: { $gt: new Date() } });
  assert(activeAfterGen === 1, 'Only one active pass remains after concurrent generatePass');
  // Verify that the surviving pass is not the initial one (i.e., it was replaced)
  const survivingPass = await QrPass.findOne({ application: leaveApp._id, revokedAt: null });
  assert(survivingPass._id.toString() !== initialPassC._id.toString(), 'Existing pass was revoked and replaced by successful transaction');

  // Test 11: missing student reference should prevent pass generation
  const appNoStudent = await LeaveApplication.create({
    applicationId: 'APPNOUSER',
    student: new mongoose.Types.ObjectId(), // points to non‑existent user
    studentId: '22BCE0000',
    studentName: 'Ghost Student',
    hostel: 'HostelA',
    room: 'A-999',
    leaveType: 'Medical',
    startDate: '2026-12-15',
    endDate: '2026-12-16',
    destination: 'Home',
    reason: 'No student record',
    parentName: 'Parent',
    parentPhone: '9876543210',
    status: 'Approved',
  });
  let missingStudentError = false;
  try { await generatePass(appNoStudent._id); } catch (e) { missingStudentError = true; }
  assert(missingStudentError, 'generatePass fails when student reference is missing');

  // Test 12: verify pass stores correct student ObjectId
  const tokenD = await generatePass(leaveApp._id);
  const passD = await QrPass.findOne({ tokenHash: crypto.createHash('sha256').update(tokenD).digest('hex') });
  assert(passD.student.toString() === student._id.toString(), 'QR pass stores correct student ObjectId');

  // Test 13: duplicate tokenHash rejection
  const duplicateHash = crypto.createHash('sha256').update(token).digest('hex');
  let dupHashError = false;
  try {
    // Attempt to insert a pass with same tokenHash manually
    await QrPass.create({
      application: leaveApp._id,
      student: student._id,
      tokenHash: duplicateHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
  } catch (e) { dupHashError = true; }
  assert(dupHashError, 'Duplicate tokenHash is rejected by unique index');

  // Test 14: transaction rollback after simulated save failure
  // Create a fresh application and ensure an active pass exists
  const rollbackApp = await LeaveApplication.create({
    applicationId: 'APPROLLBACK',
    student: student._id,
    studentId: student.rollNumber,
    studentName: student.name,
    hostel: student.hostel,
    room: student.roomNo,
    leaveType: 'Medical',
    startDate: '2026-12-20',
    endDate: '2026-12-21',
    destination: 'Home',
    reason: 'Testing rollback',
    parentName: 'Parent',
    parentPhone: '9876543210',
    status: 'Approved',
  });
  const originalToken = await generatePass(rollbackApp._id);
  const originalPass = await QrPass.findOne({ tokenHash: crypto.createHash('sha256').update(originalToken).digest('hex') });
  // Simulate a failure during the save of the new pass
  process.env.SIMULATE_QR_PASS_SAVE_FAILURE = 'true';
  let simulatedError = false;
  try { await generatePass(rollbackApp._id); } catch (e) { simulatedError = true; }
  process.env.SIMULATE_QR_PASS_SAVE_FAILURE = '';
  assert(simulatedError, 'generatePass throws on simulated save failure');
  // Verify the original pass is still active (not revoked) and only one pass exists
  const activePass = await QrPass.findOne({ application: rollbackApp._id, revokedAt: null });
  assert(activePass && activePass._id.toString() === originalPass._id.toString(), 'Original pass remains active after transaction abort');
  const totalPasses = await QrPass.countDocuments({ application: rollbackApp._id });
  assert(totalPasses === 1, 'No extra pass created after aborted transaction');


  // Cleanup
  await mongoose.disconnect();
  if (mongoInstance && mongoInstance.cleanup) await mongoInstance.cleanup();

  console.log('\nTest Summary:', passed, 'passed,', failed, 'failed');
  process.exit(failed === 0 ? 0 : 1);
}

runTests();