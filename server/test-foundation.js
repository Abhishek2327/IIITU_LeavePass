import http from 'http';
import net from 'net';
import fs from 'fs';
import { spawn } from 'child_process';
import mongoose from 'mongoose';
import app from './src/app.js';
import { connectDB, disconnectDB, getDatabaseStatus, maskMongoUri } from './src/config/db.js';

// Helper to make local HTTP requests to Express app without external supertest dependency
function request(server, path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const options = {
      hostname: '127.0.0.1',
      port: addr.port,
      path,
      method,
      headers: { 'Content-Type': 'application/json' },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json, headers: res.headers });
        } catch {
          resolve({ status: res.statusCode, body: data, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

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

async function runTests() {
  console.log('=== IIITU LeavePass: Backend Foundation Test Suite ===\n');

  // Start test server on dynamic port (0)
  const testServer = http.createServer(app);
  await new Promise((resolve) => testServer.listen(0, '127.0.0.1', resolve));

  let mongodChild = null;
  let tempDbDir = null;

  try {
    // -------------------------------------------------------------
    // Test 1: URI Masking Utility
    // -------------------------------------------------------------
    console.log('Test Group 1: URI Masking and Validation');
    const secretUri = 'mongodb+srv://admin_user:superSecretPassword123@cluster0.abc.mongodb.net/iiitu_leavepass';
    const masked = maskMongoUri(secretUri);
    assert(!masked.includes('superSecretPassword123'), 'maskMongoUri hides database password');
    assert(masked.includes('admin_user:******@cluster0'), 'maskMongoUri preserves username and host structure');

    // -------------------------------------------------------------
    // Test 2: Health Endpoint while Database is Disconnected
    // -------------------------------------------------------------
    console.log('\nTest Group 2: Health Endpoint Behavior (DB Disconnected)');
    assert(getDatabaseStatus() === 'disconnected', 'Database initial state is disconnected');

    const offlineHealth = await request(testServer, '/api/health');
    assert(offlineHealth.status === 200, 'GET /api/health returns 200 even when DB is disconnected');
    assert(offlineHealth.body.status === 'ok', 'Health response status is "ok"');
    assert(offlineHealth.body.service === 'iiitu-leavepass-api', 'Health response identifies service as "iiitu-leavepass-api"');
    assert(offlineHealth.body.database === 'disconnected', 'Health response accurately reports database as "disconnected" (not claiming connected)');

    // -------------------------------------------------------------
    // Test 3: Normal Requests Blocked with 503 when DB is Disconnected
    // -------------------------------------------------------------
    console.log('\nTest Group 3: Database Guard Middleware (DB Disconnected)');
    const blockedReq = await request(testServer, '/api/leaves');
    assert(blockedReq.status === 503, 'Normal request blocked with 503 Service Unavailable when DB is disconnected');
    assert(blockedReq.body.status === 'error', 'Error response envelope has status "error"');
    assert(blockedReq.body.message.includes('Database is currently unavailable'), 'Clear error explanation provided');

    // -------------------------------------------------------------
    // Test 4: Real MongoDB Connection Test
    // -------------------------------------------------------------
    console.log('\nTest Group 4: Real MongoDB Connection & Health Endpoint');
    
    // Check if mongod is responding on port 27017; if not, spawn temporary mongod
    const isPort27017Open = await new Promise((resolve) => {
      const s = new net.Socket();
      s.setTimeout(800);
      s.on('connect', () => { s.destroy(); resolve(true); });
      s.on('timeout', () => { s.destroy(); resolve(false); });
      s.on('error', () => resolve(false));
      s.connect(27017, '127.0.0.1');
    });

    if (!isPort27017Open) {
      tempDbDir = `/tmp/iiitu_dev_db_${Date.now()}`;
      fs.mkdirSync(tempDbDir, { recursive: true });
      const mongodPath = fs.existsSync('/usr/local/mongodb/bin/mongod') ? '/usr/local/mongodb/bin/mongod' : 'mongod';
      mongodChild = spawn(mongodPath, ['--dbpath', tempDbDir, '--port', '27017', '--bind_ip', '127.0.0.1'], { stdio: 'pipe' });
      await new Promise((resolve) => {
        mongodChild.stdout.on('data', (d) => {
          if (d.toString().includes('Waiting for connections')) resolve();
        });
      });
    }

    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/iiitu_leavepass';
    await connectDB();

    assert(mongoose.connection.readyState === 1, 'Mongoose readyState is 1 (connected)');
    assert(getDatabaseStatus() === 'connected', 'getDatabaseStatus() returns "connected"');

    // Duplicate connection call should return same connection without reconnecting
    const secondConn = await connectDB();
    assert(secondConn.readyState === 1, 'connectDB handles duplicate calls gracefully without reconnection error');

    // -------------------------------------------------------------
    // Test 5: Health Endpoint when DB is Connected
    // -------------------------------------------------------------
    console.log('\nTest Group 5: Health Endpoint Behavior (DB Connected)');
    const onlineHealth = await request(testServer, '/api/health');
    assert(onlineHealth.status === 200, 'GET /api/health returns 200 when DB is connected');
    assert(onlineHealth.body.status === 'ok', 'Health status is "ok"');
    assert(onlineHealth.body.database === 'connected', 'Health response reports database as "connected"');

    // -------------------------------------------------------------
    // Test 6: 404 Route Handler & Normal Requests Allowed when DB Connected
    // -------------------------------------------------------------
    console.log('\nTest Group 6: Routing & 404 Middleware (DB Connected)');
    const notFoundReq = await request(testServer, '/api/nonexistent-route');
    assert(notFoundReq.status === 404, 'Unknown route returns 404 Not Found');
    assert(notFoundReq.body.status === 'error', '404 envelope has status "error"');
    assert(notFoundReq.body.message.includes('Resource not found: GET /api/nonexistent-route'), '404 message identifies method and path');

    // -------------------------------------------------------------
    // Test 7: Graceful Disconnection
    // -------------------------------------------------------------
    console.log('\nTest Group 7: Graceful Shutdown & Disconnect');
    await disconnectDB();
    assert(mongoose.connection.readyState === 0, 'Mongoose readyState is 0 after disconnectDB()');
    assert(getDatabaseStatus() === 'disconnected', 'getDatabaseStatus() returns "disconnected" after disconnection');

  } finally {
    testServer.close();
    if (mongodChild) {
      await new Promise((resolve) => {
        mongodChild.on('exit', () => {
          try { fs.rmSync(tempDbDir, { recursive: true, force: true }); } catch {}
          resolve();
        });
        mongodChild.kill('SIGINT');
      });
    }
  }

  console.log('\n======================================================');
  console.log(`Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Unhandled test suite error:', err);
  process.exit(1);
});
