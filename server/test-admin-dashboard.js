import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import http from 'node:http';
import app from './src/app.js';
import User from './src/models/User.js';
import LeaveApplication, { LEAVE_STATUSES } from './src/models/LeaveApplication.js';
import { signToken } from './src/config/jwt.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_iiitu_leavepass_super_secure_random_key_min_32';
process.env.JWT_EXPIRES_IN = '1d';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/admin_dashboard_regression_test';

function getStats(server, token) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path: '/api/admin/dashboard-stats',
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          resolve({ status: res.statusCode, json: JSON.parse(raw) });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function run() {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();

  const passwordHash = await User.hashPassword('TestPass@2026!');
  const admin = await User.create({
    name: 'Dr. Prince Sharma',
    email: 'admin.stats@college.edu',
    passwordHash,
    role: 'admin',
    isActive: true,
  });
  const student1 = await User.create({
    name: 'Student One',
    email: 's1.stats@college.edu',
    passwordHash,
    role: 'student',
    rollNumber: '22BCE0001',
    isActive: true,
  });
  await User.create({
    name: 'Student Two',
    email: 's2.stats@college.edu',
    passwordHash,
    role: 'student',
    rollNumber: '22BCE0002',
    isActive: true,
  });

  const adminToken = signToken(admin);
  const studentToken = signToken(student1);
  const server = app.listen(0);

  try {
    // 0. Non-admin gets 403 Forbidden
    const unauth = await getStats(server, studentToken);
    assert.equal(unauth.status, 403);
    console.log('✓ PASS: Non-admin receives 403 Forbidden on /api/admin/dashboard-stats');

    // 1. 2 active students, 0 others
    let res = await getStats(server, adminToken);
    assert.equal(res.status, 200);
    assert.deepEqual(res.json.data, {
      totalStudents: 2,
      totalWardens: 0,
      securityGuards: 0,
      activeLeaves: 0,
      pendingApplications: 0,
      completedLeaves: 0,
    });
    console.log('✓ PASS: Initial counts match 2 students and 0 leaves/staff');

    // 2. Add 3rd student
    const student3 = await User.create({
      name: 'Student Three',
      email: 's3.stats@college.edu',
      passwordHash,
      role: 'student',
      rollNumber: '22BCE0003',
      isActive: true,
    });
    res = await getStats(server, adminToken);
    assert.equal(res.json.data.totalStudents, 3);
    console.log('✓ PASS: Adding 3rd student updates totalStudents to 3');

    // 3. Deactivate student -> totalStudents returns to 2
    await User.updateOne({ _id: student3._id }, { $set: { isActive: false } });
    res = await getStats(server, adminToken);
    assert.equal(res.json.data.totalStudents, 2);
    console.log('✓ PASS: Deactivating student excludes them from active totalStudents (2)');

    // 4. Add Warden and Security Guard
    await User.create({
      name: 'Warden Stats',
      email: 'warden.stats@college.edu',
      passwordHash,
      role: 'warden',
      isActive: true,
    });
    await User.create({
      name: 'Guard Stats',
      email: 'guard.stats@college.edu',
      passwordHash,
      role: 'security',
      isActive: true,
    });
    res = await getStats(server, adminToken);
    assert.equal(res.json.data.totalWardens, 1);
    assert.equal(res.json.data.securityGuards, 1);
    console.log('✓ PASS: Adding Warden and Security Guard updates totalWardens=1, securityGuards=1');

    // 5. Submit leave application -> pendingApplications = 1
    const leave = await LeaveApplication.create({
      applicationId: 'LA-2026-STAT01',
      student: student1._id,
      studentId: student1.rollNumber,
      studentName: student1.name,
      hostel: 'Aryabhata Boys Hostel',
      room: 'B-101',
      leaveType: 'Home Visit',
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      destination: 'Shimla',
      reason: 'Visiting family for weekend event',
      parentName: 'Parent',
      parentPhone: '9876543210',
      status: LEAVE_STATUSES.PENDING_PARENT,
    });
    res = await getStats(server, adminToken);
    assert.equal(res.json.data.pendingApplications, 1);
    assert.equal(res.json.data.activeLeaves, 0);
    console.log('✓ PASS: Submitting leave increments pendingApplications to 1');

    // 6. Approve by Head Warden -> pendingApplications = 0, activeLeaves = 1
    await LeaveApplication.updateOne(
      { _id: leave._id },
      { $set: { status: LEAVE_STATUSES.APPROVED } }
    );
    res = await getStats(server, adminToken);
    assert.equal(res.json.data.pendingApplications, 0);
    assert.equal(res.json.data.activeLeaves, 1);
    console.log('✓ PASS: Approving leave moves count from pendingApplications to activeLeaves');

    // 7. Exit Recorded stays activeLeaves=1; Returned moves to completedLeaves=1
    await LeaveApplication.updateOne(
      { _id: leave._id },
      { $set: { status: LEAVE_STATUSES.EXIT_RECORDED } }
    );
    res = await getStats(server, adminToken);
    assert.equal(res.json.data.activeLeaves, 1);
    assert.equal(res.json.data.completedLeaves, 0);

    await LeaveApplication.updateOne(
      { _id: leave._id },
      { $set: { status: LEAVE_STATUSES.RETURNED } }
    );
    res = await getStats(server, adminToken);
    assert.equal(res.json.data.activeLeaves, 0);
    assert.equal(res.json.data.completedLeaves, 1);
    console.log('✓ PASS: Returned leave moves from activeLeaves (0) to completedLeaves (1)');

    console.log('\nAll Admin Dashboard stats regression assertions passed!');
  } finally {
    server.close();
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Admin stats test failed:', err);
  process.exit(1);
});
