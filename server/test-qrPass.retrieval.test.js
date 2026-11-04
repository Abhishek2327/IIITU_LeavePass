import mongoose from 'mongoose';
import crypto from 'crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import app from '../src/app.js'; // the express app
import User from '../src/models/User.js';
import LeaveApplication from '../src/models/LeaveApplication.js';
import QrPass from '../src/models/QrPass.js';
import { generatePass } from '../src/services/qrPass.service.js';
import jwt from 'jsonwebtoken';

/** Helper to create a JWT for a user */
function signJwt(user) {
  const payload = { _id: user._id.toString(), role: user.role };
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });
}

/**
 * Retrieval endpoint tests
 */
describe('GET /api/leaves/:id/qr-pass', () => {
  let replSet, mongoUri, student, otherStudent, leaveApp, token, otherToken;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { storageEngine: 'wiredTiger' } });
    mongoUri = replSet.getUri();
    await mongoose.connect(mongoUri, { autoIndex: true });
    // Create users
    const pwdHash = await User.hashPassword('Pass123!');
    student = await User.create({
      name: 'Student One',
      email: 's1@example.com',
      passwordHash: pwdHash,
      role: 'student',
      rollNumber: '22BCE001',
      hostel: 'A',
      roomNo: '101',
      isActive: true,
    });
    otherStudent = await User.create({
      name: 'Student Two',
      email: 's2@example.com',
      passwordHash: pwdHash,
      role: 'student',
      rollNumber: '22BCE002',
      hostel: 'B',
      roomNo: '102',
      isActive: true,
    });
    // Approved leave for student
    leaveApp = await LeaveApplication.create({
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
      reason: 'Medical',
      parentName: 'Parent',
      parentPhone: '1234567890',
      status: 'Approved',
    });
    token = signJwt(student);
    otherToken = signJwt(otherStudent);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await replSet.stop();
  });

  test('student can retrieve own token', async () => {
    const plain = await generatePass(leaveApp._id);
    const res = await request(app)
      .get(`/api/leaves/${leaveApp._id}/qr-pass`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
    expect(res.body.data.token).toBe(plain);
    expect(res.body.data).toHaveProperty('expiresAt');
    expect(res.body.data).toHaveProperty('applicationId');
  });

  test('another student receives 404', async () => {
    await request(app)
      .get(`/api/leaves/${leaveApp._id}/qr-pass`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(404);
  });

  test('unauthenticated request receives 401', async () => {
    await request(app).get(`/api/leaves/${leaveApp._id}/qr-pass`).expect(401);
  });

  test('non‑student role receives 403', async () => {
    // create a warden user
    const pwdHash = await User.hashPassword('WardenPass!');
    const warden = await User.create({
      name: 'Warden',
      email: 'warden@example.com',
      passwordHash: pwdHash,
      role: 'warden',
      rollNumber: 'WARD001',
      hostel: '',
      roomNo: '',
      isActive: true,
    });
    const wardenJwt = signJwt(warden);
    await request(app)
      .get(`/api/leaves/${leaveApp._id}/qr-pass`)
      .set('Authorization', `Bearer ${wardenJwt}`)
      .expect(403);
  });

  test('pending application cannot retrieve a pass', async () => {
    const pending = await LeaveApplication.create({
      applicationId: 'APPPND',
      student: student._id,
      studentId: student.rollNumber,
      studentName: student.name,
      hostel: student.hostel,
      room: student.roomNo,
      leaveType: 'Medical',
      startDate: '2026-12-10',
      endDate: '2026-12-11',
      destination: 'Home',
      reason: 'Pending',
      parentName: 'Parent',
      parentPhone: '1234567890',
      status: 'Pending Parent Verification',
    });
    await request(app)
      .get(`/api/leaves/${pending._id}/qr-pass`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });
});

