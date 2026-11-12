// E2E workflow simulation using dev API mocks
import { authApi } from '../src/services/api/authApi.js';
import { studentApi } from '../src/services/api/studentApi.js';
import { leaveApi } from '../src/services/api/leaveApi.js';
import { parentApi } from '../src/services/api/parentApi.js';
import { securityApi } from '../src/services/api/securityApi.js';
import { mockStorage } from '../src/services/mockStorage.js';
import { LEAVE_STATUSES } from '../src/utils/constants.js';

async function run() {
  console.log('--- Student login ---');
  const studentCreds = await authApi.quickSwitch('student');
  console.log('Student logged in as', studentCreds.name);

  console.log('--- Submit leave application ---');
  const newApp = await leaveApi.createLeaveApplication({
    leaveType: 'Personal',
    startDate: '2026-12-05',
    endDate: '2026-12-06',
    destination: 'Home',
    reason: 'Family visit',
    parentName: 'Suresh Sharma',
    parentPhone: '9876543210',
    isDraft: false,
  });
  console.log('Created application id', newApp.id);

  console.log('--- Parent login ---');
  const parentCreds = await authApi.quickSwitch('parent');
  console.log('Parent logged in as', parentCreds.name);

  console.log('--- Parent OTP verification (demo) ---');
  const otpResult = await parentApi.verifyOtp(parentCreds.id, { applicationId: newApp.id, otp: '123456' });
  console.log('OTP verification', otpResult.success);

  console.log('--- Parent approve request ---');
  const parentResp = await parentApi.respondToRequest(parentCreds.id, { applicationId: newApp.id, decision: 'approve', otpVerified: true });
  console.log('Parent response status', parentResp.status);

  console.log('--- Warden login ---');
  const wardenCreds = await authApi.quickSwitch('warden');
  console.log('Warden logged in as', wardenCreds.name);

  console.log('--- Warden approval ---');
  const wardenApp = await leaveApi.approveByWarden(newApp.id, { remarks: 'Recommended', approvedBy: wardenCreds.name });
  console.log('Warden approved, status', wardenApp.status);

  console.log('--- Head Warden login ---');
  const hwCreds = await authApi.quickSwitch('head_warden');
  console.log('Head Warden logged in as', hwCreds.name);

  console.log('--- Head Warden final approval ---');
  const finalApp = await leaveApi.finalApproveByHeadWarden(newApp.id, { remarks: 'All good', approvedBy: hwCreds.name });
  console.log('Final approval status', finalApp.status);

  console.log('--- Verify QR Pass generated ---');
  const qrPass = await studentApi.getQrPass(finalApp.id);
  console.log('QR token', qrPass.token.slice(0, 8) + '...', 'expires', qrPass.expiresAt);

  console.log('--- Security login (quickSwitch) ---');
  const secCreds = await authApi.quickSwitch('security');
  console.log('Security logged in as', secCreds.name);

  console.log('--- Security scan (validate) first EXIT ---');
  const validation1 = await securityApi.validateToken(qrPass.token);
  console.log('Validation1 status', validation1.status);

  console.log('--- Record EXIT via mock API ---');
  const exitResult = await securityApi.recordExit(finalApp.id, { gate: 'Gate #1 (Main)', guardName: 'Vikram Singh' });
  console.log('Exit recorded, status', exitResult.status);

  console.log('--- Security scan second RETURN ---');
  const validation2 = await securityApi.validateToken(qrPass.token);
  console.log('Validation2 status', validation2.status);

  console.log('--- Record RETURN via mock API ---');
  const returnResult = await securityApi.recordReturn(finalApp.id, { gate: 'Gate #1 (Main)', guardName: 'Vikram Singh' });
  console.log('Return recorded, status', returnResult.status);

  console.log('--- Third scan should be INVALID (ALREADY_USED) ---');
  const validation3 = await securityApi.validateToken(qrPass.token);
  console.log('Validation3 status', validation3.status);

  console.log('--- Duplicate submission test (should be prevented) ---');
  try {
    // simulate duplicate scan while previous request unresolved: here we just call scanQrPass (real) which we cannot, so we just ensure no double exit recorded
    await securityApi.recordExit(finalApp.id);
  } catch (e) {
    console.log('Duplicate attempt error', e.message);
  }

  console.log('--- Other dashboards load (fetch data) ---');
  const adminCreds = await authApi.quickSwitch('admin');
  console.log('Admin user', adminCreds.name);
  const adminDashboard = await studentApi.getDashboardSummary();
  console.log('Dashboard stats', adminDashboard.stats);

  console.log('--- END of simulated E2E ---');
}
run().catch(err => { console.error('E2E error', err.message); process.exit(1); });
