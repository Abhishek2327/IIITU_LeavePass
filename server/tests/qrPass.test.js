// Integration test for the full QR Pass lifecycle
// Uses Node's built‑in test runner (node --test) and mongodb‑memory‑server.
// No external test framework or supertest; HTTP requests are made with the global
// fetch API (available in Node >=18). The server is started on a random port.

import crypto from 'crypto';

import assert from 'node:assert/strict';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import LeaveApplication from '../src/models/LeaveApplication.js';
import QrPass from '../src/models/QrPass.js';
import app from '../src/app.js';

let server;
let baseUrl;
let replSet;
let tokens = {};
let appId;
let qrToken;

// Helper to perform authenticated fetch
async function api(path, { method = 'GET', body, token } = {}) {
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${baseUrl}${path}`, opts);
  const json = await res.json();
  return { status: res.status, json };
}

before(async () => {
  // Start in‑memory replica set
  replSet = await MongoMemoryReplSet.create({ replSet: { storageEngine: 'wiredTiger' } });
  process.env.MONGODB_URI = replSet.getUri();

  // Connect DB (server start will also connect, but we need models usable now)
  await connectDB();

  // Seed users
  const password = await User.hashPassword('Password123');
  const users = [
    { name: 'Student One', email: 'student1@example.com', role: 'student', rollNumber: 'S001', passwordHash: password },
    { name: 'Parent One', email: 'parent1@example.com', role: 'parent', passwordHash: password },
    { name: 'Warden One', email: 'warden1@example.com', role: 'warden', passwordHash: password },
    { name: 'Head Warden', email: 'headwarden@example.com', role: 'head_warden', passwordHash: password },
    { name: 'Security Guard', email: 'security@example.com', role: 'security', passwordHash: password },
  ];
  for (const u of users) {
    const user = new User(u);
    await user.save();
  }

  // Start the Express server on an arbitrary port
  server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'string' ? address : address.port;
  baseUrl = `http://127.0.0.1:${port}/api`;

  // Authenticate each user and store JWTs
  for (const u of users) {
    const { json } = await api('/auth/login', { method: 'POST', body: { email: u.email, password: 'Password123' } });
    tokens[u.role] = json.data.token;
  }
});

after(async () => {
  // Graceful shutdown
  await server.close();
  await disconnectDB();
  await replSet.stop();
});

describe('QR Pass full lifecycle', async () => {
  it('Student creates a leave application', async () => {
    const leave = {
      studentId: 'S001',
      studentName: 'Student One',
      hostel: 'A',
      room: '101',
      leaveType: 'Home Visit',
      startDate: '2024-01-01',
      endDate: '2024-01-02',
      destination: 'Home Town',
      reason: 'Family emergency, need to be with parents.',
      parentName: 'Parent One',
      parentPhone: '1234567890',
    };
    const { status, json } = await api('/leaves', { method: 'POST', body: leave, token: tokens.student });
    assert.equal(status, 200, 'Create leave should succeed');
    assert.ok(json.success);
    appId = json.data._id; // internal Mongo _id
  });

  it('Parent approves the application', async () => {
    const { status, json } = await api(`/${appId}/parent-respond`, {
      method: 'POST',
      body: { decision: 'approve', remarks: 'Approved by parent.' },
      token: tokens.parent,
    });
    assert.equal(status, 200);
    assert.equal(json.data.status, 'Parent Verified');
  });

  it('Warden recommends approval', async () => {
    const { status, json } = await api(`/${appId}/approve-warden`, {
      method: 'POST',
      body: { remarks: 'Warden recommendation.' },
      token: tokens.warden,
    });
    assert.equal(status, 200);
    assert.equal(json.data.status, 'Pending Head Warden Approval');
  });

  it('Head Warden final approval creates a QrPass', async () => {
    const { status, json } = await api(`/${appId}/approve-head-warden`, {
      method: 'POST',
      body: { remarks: 'Final approval.' },
      token: tokens.head_warden,
    });
    assert.equal(status, 200);
    assert.equal(json.data.status, 'Approved');
    // Verify exactly one active QrPass exists
    const active = await QrPass.countDocuments({ application: appId, revokedAt: null });
    assert.equal(active, 1, 'One active QR pass should be present');
  });

  it('Student retrieves the QR token via real endpoint', async () => {
    const { status, json } = await api(`/${appId}/qr-pass`, { token: tokens.student });
    assert.equal(status, 200);
    assert.ok(json.success);
    qrToken = json.data.token;
    assert.ok(qrToken, 'QR token should be returned');
    // Ensure token hash stored matches
    const pass = await QrPass.findOne({ application: appId });
    const tokenHash = crypto.createHash('sha256').update(qrToken).digest('hex');
    assert.equal(pass.tokenHash, tokenHash, 'Stored tokenHash must match plaintext token');
    // Plain token must NOT be persisted
    assert.equal(pass.encryptedToken, undefined, 'Plain token should not be stored in DB');
  });

  it('First security scan records EXIT', async () => {
    const { status, json } = await api('/qr/scan', {
      method: 'POST',
      body: { token: qrToken, gate: 'Main Gate' },
      token: tokens.security,
    });
    assert.equal(status, 200);
    assert.equal(json.action, 'EXIT_RECORDED');
    // Verify application status updated
    const app = await LeaveApplication.findById(appId);
    assert.equal(app.status, 'Exit Recorded');
  });

  it('Second security scan records RETURN and revokes the pass', async () => {
    const { status, json } = await api('/qr/scan', {
      method: 'POST',
      body: { token: qrToken, gate: 'Main Gate' },
      token: tokens.security,
    });
    assert.equal(status, 200);
    assert.equal(json.action, 'RETURN_RECORDED');
    const pass = await QrPass.findOne({ application: appId });
    assert.ok(pass.revokedAt, 'Pass must be revoked after return');
    const app = await LeaveApplication.findById(appId);
    assert.equal(app.status, 'Returned');
  });

  it('Third scan is rejected', async () => {
    const { status, json } = await api('/qr/scan', {
      method: 'POST',
      body: { token: qrToken, gate: 'Main Gate' },
      token: tokens.security,
    });
    assert.equal(status, 400);
    assert.match(json.message, /already been used|revoked/i);
  });

  it('Duplicate EXIT attempt is rejected', async () => {
    // Create a fresh application to test duplicate exit
    const leave = {
      studentId: 'S001',
      studentName: 'Student One',
      hostel: 'A',
      room: '101',
      leaveType: 'Home Visit',
      startDate: '2024-02-01',
      endDate: '2024-02-02',
      destination: 'Home Town',
      reason: 'Another family reason.',
      parentName: 'Parent One',
      parentPhone: '1234567890',
    };
    const { json: createJson } = await api('/leaves', { method: 'POST', body: leave, token: tokens.student });
    const newId = createJson.data._id;
    // progress to approved quickly using helpers
    await api(`/${newId}/parent-respond`, { method: 'POST', body: { decision: 'approve' }, token: tokens.parent });
    await api(`/${newId}/approve-warden`, { method: 'POST', body: {}, token: tokens.warden });
    await api(`/${newId}/approve-head-warden`, { method: 'POST', body: {}, token: tokens.head_warden });
    const { json: tokenJson } = await api(`/${newId}/qr-pass`, { token: tokens.student });
    const freshToken = tokenJson.data.token;
    // First EXIT
    await api('/qr/scan', { method: 'POST', body: { token: freshToken, gate: 'Gate A' }, token: tokens.security });
    // Duplicate EXIT should fail
    const { status, json } = await api('/qr/scan', { method: 'POST', body: { token: freshToken, gate: 'Gate A' }, token: tokens.security });
    assert.equal(status, 400);
    assert.match(json.message, /already recorded/i);
  });

  it('Unauthorized student cannot fetch another student QR pass', async () => {
    // Create a second student
    const password = await User.hashPassword('Password123');
    const otherStudent = new User({ name: 'Student Two', email: 'student2@example.com', role: 'student', rollNumber: 'S002', passwordHash: password });
    await otherStudent.save();
    const { json: loginJson } = await api('/auth/login', { method: 'POST', body: { email: 'student2@example.com', password: 'Password123' } });
    const otherToken = loginJson.data.token;
    // Attempt to get first application's QR pass with other student token
    const { status, json } = await api(`/${appId}/qr-pass`, { token: otherToken });
    assert.equal(status, 404);
  });
});
