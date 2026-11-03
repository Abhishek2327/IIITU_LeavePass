import mongoose from 'mongoose';
import { Readable } from 'stream';
import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import fs from 'fs';
import net from 'net';
import jwt from 'jsonwebtoken';
import app from './src/app.js';
import User from './src/models/User.js';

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
      uri: 'mongodb://127.0.0.1:27017/iiitu_leavepass_frontend_auth_test',
      cleanup: async () => {},
    };
  }

  const testDbDir = `/tmp/iiitu_frontauth_test_db_${Date.now()}`;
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

    child.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });

  return {
    uri: 'mongodb://127.0.0.1:27018/iiitu_leavepass_frontend_auth_test',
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
  console.log(' IIITU LeavePass — Phase 3.1: Frontend Auth Integration Test');
  console.log('================================================================\n');

  let mongoInstance;
  try {
    mongoInstance = await ensureMongoInstance();
    console.log(`[Test Environment] Connecting to isolated test database: ${mongoInstance.uri}`);
    await mongoose.connect(mongoInstance.uri, { autoIndex: true, serverSelectionTimeoutMS: 5000 });
    await User.deleteMany({});
  } catch (err) {
    console.error('[FATAL TEST SETUP ERROR]: Could not start or connect to isolated test database:', err.message);
    process.exit(1);
  }

  try {
    const devPassword = 'DevPass@2026!';
    const passwordHash = await User.hashPassword(devPassword);

    // Provision all 6 roles
    const studentUser = await User.create({
      name: 'Aarav Sharma',
      email: 'aarav.sharma@college.edu',
      passwordHash,
      role: 'student',
      rollNumber: '22BCE1045',
      department: 'Computer Science & Engineering',
      semester: 5,
      hostel: 'Aryabhata Boys Hostel',
      roomNo: 'B-204',
      phone: '9876543210',
      isActive: true,
    });

    await User.create({
      name: 'Suresh Sharma',
      email: 'suresh.sharma@parent.college.edu',
      passwordHash,
      role: 'parent',
      relationship: 'Father',
      parentStudentIds: [studentUser._id],
      phone: '9812345678',
      isActive: true,
    });

    await User.create({
      name: 'Rajesh Kumar',
      email: 'warden.abh@college.edu',
      passwordHash,
      role: 'warden',
      hostel: 'Aryabhata Boys Hostel',
      phone: '9988776655',
      isActive: true,
    });

    await User.create({
      name: 'Dr. Sunita Verma',
      email: 'chiefwarden@college.edu',
      passwordHash,
      role: 'head_warden',
      phone: '9911223344',
      isActive: true,
    });

    await User.create({
      name: 'Vikram Singh',
      email: 'guard.gate1@college.edu',
      passwordHash,
      role: 'security',
      phone: '9898989898',
      isActive: true,
    });

    await User.create({
      name: 'Prof. Amitabh Sengupta',
      email: 'admin@college.edu',
      passwordHash,
      role: 'admin',
      phone: '9765432100',
      isActive: true,
    });

    // Inactive user
    await User.create({
      name: 'Deactivated User',
      email: 'disabled@college.edu',
      passwordHash,
      role: 'student',
      isActive: false,
    });

    // -------------------------------------------------------------------------
    // Test 1: Successful Login for All 6 Institutional Roles
    // -------------------------------------------------------------------------
    console.log('Test Group 1: Successful Login for All 6 Roles (POST /api/auth/login)');

    const rolesToTest = [
      { role: 'student', email: 'aarav.sharma@college.edu', name: 'Aarav Sharma' },
      { role: 'parent', email: 'suresh.sharma@parent.college.edu', name: 'Suresh Sharma' },
      { role: 'warden', email: 'warden.abh@college.edu', name: 'Rajesh Kumar' },
      { role: 'head_warden', email: 'chiefwarden@college.edu', name: 'Dr. Sunita Verma' },
      { role: 'security', email: 'guard.gate1@college.edu', name: 'Vikram Singh' },
      { role: 'admin', email: 'admin@college.edu', name: 'Prof. Amitabh Sengupta' },
    ];

    const tokens = {};

    for (const r of rolesToTest) {
      const res = await dispatch(app, {
        method: 'POST',
        url: '/api/auth/login',
        body: { email: r.email, password: devPassword },
      });

      assert(res.status === 200, `Login for role '${r.role}' returns HTTP 200 OK`);
      assert(res.body.success === true, `Response success is true for ${r.role}`);
      assert(typeof res.body.data?.token === 'string', `Signed JWT returned for ${r.role}`);
      assert(res.body.data?.user?.role === r.role, `Database role is '${r.role}' (not client-trusted)`);
      assert(res.body.data?.user?.name === r.name, `User name matches for ${r.role}`);
      assert(res.body.data?.user?.passwordHash === undefined, `passwordHash strictly omitted for ${r.role}`);

      tokens[r.role] = res.body.data.token;
    }

    // -------------------------------------------------------------------------
    // Test 2: Session Restoration (GET /api/auth/me) for All Roles
    // -------------------------------------------------------------------------
    console.log('\nTest Group 2: Session Restoration on Refresh (GET /api/auth/me)');

    for (const r of rolesToTest) {
      const token = tokens[r.role];
      const res = await dispatch(app, {
        method: 'GET',
        url: '/api/auth/me',
        headers: { Authorization: `Bearer ${token}` },
      });

      assert(res.status === 200, `/api/auth/me returns 200 for ${r.role}`);
      assert(res.body.data?.user?.email === r.email, `Session restored for ${r.email}`);
      assert(res.body.data?.user?.role === r.role, `Session returns database-verified role '${r.role}'`);
      assert(res.body.data?.user?.passwordHash === undefined, `passwordHash never exposed on session restoration`);
    }

    // -------------------------------------------------------------------------
    // Test 3: Invalid Credentials Handling (401 Generic Envelope)
    // -------------------------------------------------------------------------
    console.log('\nTest Group 3: Invalid Credentials, Unknown Email & Inactive Account Handling');

    // 3.1 Incorrect password
    const wrongPassRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'aarav.sharma@college.edu', password: 'WrongPassword123!' },
    });
    assert(wrongPassRes.status === 401, 'Incorrect password returns HTTP 401');
    assert(wrongPassRes.body.message === 'Invalid email or password.', 'Generic error message for wrong password');

    // 3.2 Unknown email
    const unknownEmailRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'nobody@college.edu', password: 'AnyPassword123!' },
    });
    assert(unknownEmailRes.status === 401, 'Unknown email returns HTTP 401');
    assert(unknownEmailRes.body.message === 'Invalid email or password.', 'Identical generic message prevents user enumeration');

    // 3.3 Inactive account
    const inactiveRes = await dispatch(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'disabled@college.edu', password: devPassword },
    });
    assert(inactiveRes.status === 401, 'Inactive account returns HTTP 401');
    assert(inactiveRes.body.message === 'Invalid email or password.', 'Inactive account returns identical generic message');

    // -------------------------------------------------------------------------
    // Test 4: Expired / Invalid Token Handling on Protected Route
    // -------------------------------------------------------------------------
    console.log('\nTest Group 4: Expired, Invalid & Missing Token Handling on GET /api/auth/me');

    // 4.1 Missing token
    const noTokenRes = await dispatch(app, { method: 'GET', url: '/api/auth/me' });
    assert(noTokenRes.status === 401, 'Missing Authorization header returns HTTP 401');

    // 4.2 Malformed token
    const malformedRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: 'Bearer this-is-not-a-valid-jwt' },
    });
    assert(malformedRes.status === 401, 'Malformed token returns HTTP 401');

    // 4.3 Expired token
    const expiredToken = jwt.sign(
      { sub: studentUser._id.toString(), role: 'student' },
      process.env.JWT_SECRET,
      { expiresIn: '-10s' }
    );
    const expiredRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert(expiredRes.status === 401, 'Expired token returns HTTP 401');

    // -------------------------------------------------------------------------
    // Test 5: Logout Endpoint
    // -------------------------------------------------------------------------
    console.log('\nTest Group 5: POST /api/auth/logout');

    const logoutRes = await dispatch(app, { method: 'POST', url: '/api/auth/logout' });
    assert(logoutRes.status === 200, 'POST /api/auth/logout returns HTTP 200 OK');
    assert(logoutRes.body.success === true, 'Logout reports success true');

    // -------------------------------------------------------------------------
    // Test 6: Role Authorization Invariant (Untrusted Client Roles)
    // -------------------------------------------------------------------------
    console.log('\nTest Group 6: Role Authorization Invariant');

    // Student token on warden-protected route -> 403 Forbidden
    const studentForbiddenRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/test-role-protected',
      headers: { Authorization: `Bearer ${tokens.student}` },
    });
    assert(studentForbiddenRes.status === 403, 'Student access to warden route returns HTTP 403 Forbidden');

    // Warden token on warden-protected route -> 200 OK
    const wardenAllowedRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/test-role-protected',
      headers: { Authorization: `Bearer ${tokens.warden}` },
    });
    assert(wardenAllowedRes.status === 200, 'Warden access to warden route returns HTTP 200 OK');

    // Forged token: claim role is 'warden' but database user is student Aarav
    const forgedToken = jwt.sign(
      { sub: studentUser._id.toString(), role: 'warden' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    const forgedRes = await dispatch(app, {
      method: 'GET',
      url: '/api/auth/test-role-protected',
      headers: { Authorization: `Bearer ${forgedToken}` },
    });
    assert(forgedRes.status === 403, 'Forged JWT role is rejected; database user role is strictly enforced (HTTP 403)');

    // -------------------------------------------------------------------------
    // Test 7: JWT Privacy in Error Responses & Safe Serialization
    // -------------------------------------------------------------------------
    console.log('\nTest Group 7: JWT Privacy & Error Message Invariants');

    assert(!JSON.stringify(wrongPassRes.body).includes('ey'), 'Error response does not leak JWT string (wrong password)');
    assert(!JSON.stringify(unknownEmailRes.body).includes('ey'), 'Error response does not leak JWT string (unknown email)');
    assert(!JSON.stringify(inactiveRes.body).includes('ey'), 'Error response does not leak JWT string (inactive user)');
    assert(!JSON.stringify(malformedRes.body).includes('ey'), 'Error response does not leak JWT string (malformed token)');
    assert(!JSON.stringify(expiredRes.body).includes('ey'), 'Error response does not leak JWT string (expired token)');
    assert(!JSON.stringify(wrongPassRes.body).includes('passwordHash'), 'No passwordHash in failed auth response');
    assert(!JSON.stringify(forgedRes.body).includes('passwordHash'), 'No passwordHash in forbidden route response');

  } finally {
    try {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    } catch {}

    if (mongoInstance?.cleanup) {
      await mongoInstance.cleanup();
    }
  }

  console.log('\n================================================================');
  console.log(`Frontend Auth Integration Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('[Unhandled Test Error]:', err);
  process.exit(1);
});
