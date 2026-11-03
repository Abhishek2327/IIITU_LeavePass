import mongoose from 'mongoose';
import { Readable } from 'stream';
import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import fs from 'fs';
import net from 'net';
import jwt from 'jsonwebtoken';
import app from './src/app.js';
import User from './src/models/User.js';
import { signToken, getJwtSecret } from './src/config/jwt.js';
import { seedDevelopmentUsers } from './src/scripts/seedUsers.js';

// Setup environment for testing
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_iiitu_leavepass_super_secure_random_key_min_32';
process.env.JWT_EXPIRES_IN = '1d';

// Test counters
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
 * Executes express routes without network/TCP binding.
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
      resolve({ status: statusCode, body: data, headers: resHeaders });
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

/**
 * Checks if a TCP port is responding.
 */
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

/**
 * Starts an isolated ephemeral mongod if no local MongoDB instance is active.
 */
async function ensureMongoInstance() {
  const is27017Open = await checkPort(27017);
  if (is27017Open) {
    return {
      uri: 'mongodb://127.0.0.1:27017/iiitu_leavepass_test_isolated',
      cleanup: async () => {},
    };
  }

  // Attempt to spawn temporary mongod process on port 27018
  const testDbDir = `/tmp/iiitu_auth_test_db_${Date.now()}`;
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

    child.stderr.on('data', (_d) => {
      // ignore verbose startup logs unless error
    });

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
  console.log(' IIITU LeavePass — Phase 2.2: Authentication & User Test Suite');
  console.log('================================================================\n');

  let mongoInstance;
  try {
    mongoInstance = await ensureMongoInstance();
    console.log(`[Test Environment] Connecting to isolated test database: ${mongoInstance.uri}`);
    await mongoose.connect(mongoInstance.uri, { autoIndex: true, serverSelectionTimeoutMS: 5000 });
    // Clean test collection only
    await User.deleteMany({});
  } catch (err) {
    console.error('[FATAL TEST SETUP ERROR]: Could not start or connect to isolated test database:', err.message);
    process.exit(1);
  }

  try {
    // -------------------------------------------------------------------------
    // Test Group 1: User Model Invariants & Password Hashing
    // -------------------------------------------------------------------------
    console.log('Test Group 1: User Model Invariants, Safe Serialization & Password Hashing');

    const hashedPassword = await User.hashPassword('SecretStudent123!');
    assert(hashedPassword.startsWith('$2a$') || hashedPassword.startsWith('$2b$'), 'User.hashPassword produces valid bcrypt hash');

    const studentUser = await User.create({
      name: 'Aarav Sharma',
      email: 'AARAV.SHARMA@college.EDU', // Mixed case to test lowercase normalization
      passwordHash: hashedPassword,
      role: 'student',
      rollNumber: '22bce1045',
      department: 'Computer Science & Engineering',
      semester: 5,
      hostel: 'Aryabhata Boys Hostel',
      roomNo: 'B-204',
      isActive: true,
    });

    assert(studentUser.email === 'aarav.sharma@college.edu', 'Email is normalized to lowercase');
    assert(studentUser.rollNumber === '22BCE1045', 'Roll number is normalized to uppercase');

    // Test comparePassword
    const matchSuccess = await studentUser.comparePassword('SecretStudent123!');
    const matchFail = await studentUser.comparePassword('WrongPassword123!');
    assert(matchSuccess === true, 'comparePassword correctly validates correct password');
    assert(matchFail === false, 'comparePassword correctly rejects wrong password');

    // Test safe serialization
    const safeObj = studentUser.toSafeObject();
    assert(safeObj.passwordHash === undefined, 'toSafeObject strictly omits passwordHash');
    assert(safeObj.id === studentUser._id.toString(), 'toSafeObject maps _id to id string');

    const jsonString = JSON.stringify(studentUser);
    assert(!jsonString.includes('passwordHash'), 'toJSON transformation strictly strips passwordHash');
    assert(!jsonString.includes('SecretStudent123'), 'toJSON never leaks secret');

    // Verify default query excludes passwordHash
    const fetchedWithoutHash = await User.findById(studentUser._id);
    assert(fetchedWithoutHash.passwordHash === undefined, 'Ordinary findById excludes passwordHash by default (select: false)');

    // Duplicate email rejection
    let duplicateRejected = false;
    try {
      await User.create({
        name: 'Aarav Duplicate',
        email: 'aarav.sharma@college.edu',
        passwordHash: hashedPassword,
        role: 'student',
      });
    } catch (err) {
      duplicateRejected = err.code === 11000;
    }
    assert(duplicateRejected, 'Duplicate email throws MongoDB code 11000 unique key collision');

    // -------------------------------------------------------------------------
    // Test Group 2: Authentication Endpoints — Login Behavior
    // -------------------------------------------------------------------------
    console.log('\nTest Group 2: POST /api/auth/login');

    // 2.1 Successful login
    const loginRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'aarav.sharma@college.edu', password: 'SecretStudent123!' },
    });

    assert(loginRes.status === 200, 'Successful login returns HTTP 200 OK');
    assert(loginRes.body.success === true, 'Response body success is true');
    assert(typeof loginRes.body.data.token === 'string', 'Response contains signed JWT token');
    assert(loginRes.body.data.user.id === studentUser._id.toString(), 'Response user contains database id');
    assert(loginRes.body.data.user.email === 'aarav.sharma@college.edu', 'Response user contains email');
    assert(loginRes.body.data.user.role === 'student', 'Response user contains role');
    assert(loginRes.body.data.user.passwordHash === undefined, 'Response user NEVER returns passwordHash');
    const studentToken = loginRes.body.data.token;

    // 2.2 Incorrect password
    const wrongPassRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'aarav.sharma@college.edu', password: 'IncorrectPassword' },
    });
    assert(wrongPassRes.status === 401, 'Incorrect password returns HTTP 401');
    assert(wrongPassRes.body.message === 'Invalid email or password.', 'Generic error returned for wrong password');

    // 2.3 Unknown email
    const unknownEmailRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'nonexistent.user@college.edu', password: 'SecretStudent123!' },
    });
    assert(unknownEmailRes.status === 401, 'Unknown email returns HTTP 401');
    assert(unknownEmailRes.body.message === 'Invalid email or password.', 'Identical generic error returned for unknown email (no enumeration)');

    // 2.4 Missing credentials
    const missingPassRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'aarav.sharma@college.edu' },
    });
    assert(missingPassRes.status === 400, 'Missing password returns HTTP 400 Bad Request');

    const missingEmailRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { password: 'SecretStudent123!' },
    });
    assert(missingEmailRes.status === 400, 'Missing email returns HTTP 400 Bad Request');

    // 2.5 Inactive account
    await User.create({
      name: 'Disabled User',
      email: 'disabled@college.edu',
      passwordHash: hashedPassword,
      role: 'student',
      isActive: false,
    });

    const inactiveLoginRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'disabled@college.edu', password: 'SecretStudent123!' },
    });
    assert(inactiveLoginRes.status === 401, 'Inactive account login returns HTTP 401');
    assert(inactiveLoginRes.body.message === 'Invalid email or password.', 'Inactive account returns identical generic 401 error (no user enumeration)');

    // -------------------------------------------------------------------------
    // Test Group 3: Protected Profile Endpoint — GET /api/auth/me
    // -------------------------------------------------------------------------
    console.log('\nTest Group 3: GET /api/auth/me');

    // 3.1 Valid JWT accessing /api/auth/me
    const meRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(meRes.status === 200, 'Valid JWT accessing /api/auth/me returns HTTP 200 OK');
    assert(meRes.body.data.user.email === 'aarav.sharma@college.edu', '/api/auth/me returns matching user email');
    assert(meRes.body.data.user.role === 'student', '/api/auth/me returns database-derived role');
    assert(meRes.body.data.user.passwordHash === undefined, '/api/auth/me strictly omits passwordHash');

    // 3.2 Missing token
    const missingTokenRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
    });
    assert(missingTokenRes.status === 401, 'Missing token returns HTTP 401');
    assert(missingTokenRes.body.message.includes('Authorization header missing'), 'Clear message for missing header');

    // 3.3 Malformed token
    const malformedTokenRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: 'Basic not-a-bearer-token' },
    });
    assert(malformedTokenRes.status === 401, 'Malformed token returns HTTP 401');

    // 3.4 Invalid token string
    const invalidTokenRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: 'Bearer invalid.token.payload' },
    });
    assert(invalidTokenRes.status === 401, 'Invalid signature token returns HTTP 401');

    // 3.5 Expired token
    const expiredToken = jwt.sign(
      { sub: studentUser._id.toString(), role: 'student' },
      process.env.JWT_SECRET,
      { expiresIn: '-1s' }
    );
    const expiredRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert(expiredRes.status === 401, 'Expired token returns HTTP 401');
    assert(expiredRes.body.message.includes('expired'), 'Expired token returns expiration message');

    // 3.6 Disabled or deleted user with old valid token
    const deletedUser = await User.create({
      name: 'Temporary User',
      email: 'temp@college.edu',
      passwordHash: hashedPassword,
      role: 'student',
      isActive: true,
    });
    const deletedUserToken = signToken(deletedUser);
    // Delete user from database
    await User.findByIdAndDelete(deletedUser._id);

    const oldTokenRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${deletedUserToken}` },
    });
    assert(oldTokenRes.status === 401, 'Deleted user with old token returns HTTP 401');

    // Disabled user with valid token
    const deactivatedUser = await User.create({
      name: 'Deactivated Later',
      email: 'deact@college.edu',
      passwordHash: hashedPassword,
      role: 'student',
      isActive: true,
    });
    const deactToken = signToken(deactivatedUser);
    await User.findByIdAndUpdate(deactivatedUser._id, { isActive: false });

    const deactRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${deactToken}` },
    });
    assert(deactRes.status === 401, 'Deactivated user with active token is rejected with HTTP 401');

    // -------------------------------------------------------------------------
    // Test Group 4: Role-Based Authorization
    // -------------------------------------------------------------------------
    console.log('\nTest Group 4: Role-Based Authorization Middleware');

    const wardenUser = await User.create({
      name: 'Rajesh Kumar',
      email: 'warden.abh@college.edu',
      passwordHash: hashedPassword,
      role: 'warden',
      isActive: true,
    });
    const wardenToken = signToken(wardenUser);

    // Student attempting to access warden-only route
    const studentAccessRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/test-role-protected',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(studentAccessRes.status === 403, 'Student access to warden route returns HTTP 403 Forbidden');
    assert(studentAccessRes.body.message.includes('Forbidden'), 'Forbidden error envelope returned');

    // Warden accessing warden-only route
    const wardenAccessRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/test-role-protected',
      headers: { Authorization: `Bearer ${wardenToken}` },
    });
    assert(wardenAccessRes.status === 200, 'Warden access to warden route returns HTTP 200 OK');
    assert(wardenAccessRes.body.success === true, 'Authorized role successfully executes handler');

    // Forged role in JWT: attacker tampers with JWT payload claiming role: 'warden' for a student
    const forgedToken = jwt.sign(
      { sub: studentUser._id.toString(), role: 'warden' },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );
    const forgedAccessRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/test-role-protected',
      headers: { Authorization: `Bearer ${forgedToken}` },
    });
    assert(forgedAccessRes.status === 403, 'Forged JWT role claim is rejected; database-derived role is strictly enforced');

    // -------------------------------------------------------------------------
    // Test Group 5: Prohibited Public Privileged-Role Registration
    // -------------------------------------------------------------------------
    console.log('\nTest Group 5: Prohibited Public Privileged-Role Registration');

    const regAdminRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: { name: 'Fake Admin', email: 'fakeadmin@college.edu', password: 'Pass', role: 'admin' },
    });
    assert(regAdminRes.status === 403, 'Attempting public registration for admin returns 403 Forbidden');

    const regWardenRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: { name: 'Fake Warden', email: 'fakewarden@college.edu', password: 'Pass', role: 'warden' },
    });
    assert(regWardenRes.status === 403, 'Attempting public registration for warden returns 403 Forbidden');

    const regSecurityRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: { name: 'Fake Security', email: 'fakesecurity@college.edu', password: 'Pass', role: 'security' },
    });
    assert(regSecurityRes.status === 403, 'Attempting public registration for security returns 403 Forbidden');

    // -------------------------------------------------------------------------
    // Test Group 6: Logout Behavior & Documented Limitations
    // -------------------------------------------------------------------------
    console.log('\nTest Group 6: POST /api/auth/logout');

    const logoutRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/logout',
    });
    assert(logoutRes.status === 200, 'POST /api/auth/logout returns HTTP 200 OK');
    assert(logoutRes.body.success === true, 'Logout response reports success true');
    assert(
      logoutRes.body.message.includes('stateless via JWT') && logoutRes.body.message.includes('remain cryptographically valid until expiration'),
      'Logout accurately documents stateless JWT behavior without false server-side invalidation claims'
    );

    // -------------------------------------------------------------------------
    // Test Group 7: Parent-Student Relationships
    // -------------------------------------------------------------------------
    console.log('\nTest Group 7: Parent-Student Links & Relationship Validation');

    // Provision parent linked to Aarav
    const parentUser = await User.create({
      name: 'Suresh Sharma',
      email: 'suresh.sharma@parent.college.edu',
      passwordHash: hashedPassword,
      role: 'parent',
      relationship: 'Father',
      parentStudentIds: [studentUser._id, studentUser._id], // duplicate test
      isActive: true,
    });

    assert(parentUser.parentStudentIds.length === 1, 'Pre-save hook deduplicates parentStudentIds');
    assert(parentUser.parentStudentIds[0].toString() === studentUser._id.toString(), 'Parent correctly links to student MongoDB ObjectId');

    // Populated reference never leaks passwordHash
    const populatedParent = await User.findById(parentUser._id).populate('parentStudentIds');
    const popJson = populatedParent.toJSON();
    assert(popJson.parentStudentIds[0].passwordHash === undefined, 'Populated parent-student reference never exposes passwordHash');

    // Reject linking non-student (e.g. warden) to parent
    let nonStudentRejected = false;
    try {
      await User.create({
        name: 'Invalid Parent 1',
        email: 'invparent1@college.edu',
        passwordHash: hashedPassword,
        role: 'parent',
        parentStudentIds: [wardenUser._id],
      });
    } catch (err) {
      nonStudentRejected = err.message.includes('Relationship validation failed');
    }
    assert(nonStudentRejected, 'Attempting to link non-student (warden) to parent is rejected by database validation');

    // Reject linking non-existent ID to parent
    let nonExistentRejected = false;
    try {
      await User.create({
        name: 'Invalid Parent 2',
        email: 'invparent2@college.edu',
        passwordHash: hashedPassword,
        role: 'parent',
        parentStudentIds: [new mongoose.Types.ObjectId()],
      });
    } catch (err) {
      nonExistentRejected = err.message.includes('Relationship validation failed');
    }
    assert(nonExistentRejected, 'Attempting to link non-existent student ID to parent is rejected');

    // Reject non-parent storing parentStudentIds
    let nonParentRejected = false;
    try {
      await User.create({
        name: 'Invalid Student Links',
        email: 'invstudentlinks@college.edu',
        passwordHash: hashedPassword,
        role: 'student',
        parentStudentIds: [studentUser._id],
      });
    } catch (err) {
      nonParentRejected = err.message.includes('Only users with role parent');
    }
    assert(nonParentRejected, 'Non-parent user storing parentStudentIds is rejected by schema validation');

    // -------------------------------------------------------------------------
    // Test Group 8: Health Endpoint Compatibility
    // -------------------------------------------------------------------------
    console.log('\nTest Group 8: Observability Health Check');

    const healthRes = await dispatch(app, {
      method: 'GET',
      url: '/api/health',
    });
    assert(healthRes.status === 200, 'GET /api/health returns HTTP 200');
    assert(healthRes.body.database === 'connected', 'GET /api/health accurately reports database as connected');

    // -------------------------------------------------------------------------
    // Test Group 9: Production Invariants & Seeding Safety
    // -------------------------------------------------------------------------
    console.log('\nTest Group 9: Production Security Invariants & Seeding Safety');

    const origEnv = process.env.NODE_ENV;
    const origSecret = process.env.JWT_SECRET;
    try {
      process.env.NODE_ENV = 'production';

      // Missing secret in production
      process.env.JWT_SECRET = '';
      let missingSecretCaught = false;
      try {
        getJwtSecret();
      } catch {
        missingSecretCaught = true;
      }
      assert(missingSecretCaught, 'In production, getJwtSecret() refuses to run with empty JWT_SECRET');

      // Too short secret in production
      process.env.JWT_SECRET = 'short_secret_under_32_chars';
      let shortSecretCaught = false;
      try {
        getJwtSecret();
      } catch {
        shortSecretCaught = true;
      }
      assert(shortSecretCaught, 'In production, getJwtSecret() refuses secrets shorter than 32 characters');

      // Disallowed default placeholder secret in production
      process.env.JWT_SECRET = 'your-super-secret-jwt-signing-key-min-32-chars-long';
      let defaultSecretCaught = false;
      try {
        getJwtSecret();
      } catch {
        defaultSecretCaught = true;
      }
      assert(defaultSecretCaught, 'In production, getJwtSecret() refuses known placeholder secrets');

      // Seed script strictly refused in production
      let seedInProdCaught = false;
      try {
        await seedDevelopmentUsers();
      } catch {
        seedInProdCaught = true;
      }
      assert(seedInProdCaught, 'seedDevelopmentUsers() strictly refuses to execute in production');
    } finally {
      process.env.NODE_ENV = origEnv;
      process.env.JWT_SECRET = origSecret;
    }

    // Seed script preserves existing accounts and credentials without overwriting
    const studentBefore = await User.findById(studentUser._id).select('+passwordHash');
    await seedDevelopmentUsers();
    const studentAfter = await User.findById(studentUser._id).select('+passwordHash');
    assert(
      studentBefore.passwordHash === studentAfter.passwordHash,
      'seedDevelopmentUsers() preserves existing accounts without unexpectedly overwriting credentials'
    );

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
  console.log(`Phase 2.2 Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('[Unhandled Test Error]:', err);
  process.exit(1);
});
