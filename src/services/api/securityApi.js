import { mockStorage } from '../mockStorage';
import { LEAVE_STATUSES } from '../../utils/constants';
import axiosClient from './axiosClient';

const delay = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

export const securityApi = {
  /**
   * Validate a Leave Pass token scanned or manually entered (mock implementation).
   */
  async validateToken(rawToken) {
    await delay();
    if (!rawToken || !rawToken.trim()) {
      return { status: 'INVALID', message: 'Empty token provided' };
    }

    // Existing mock validation – retains uppercase handling for legacy UI.
    const token = rawToken.trim().toUpperCase();
    const apps = mockStorage.getApplications();
    const app = apps.find((a) => a.leaveToken?.toUpperCase() === token || a.id?.toUpperCase() === token);

    if (!app) {
      mockStorage.addAuditLog({
        user: 'Security Terminal',
        role: 'Security',
        action: 'Invalid Scan Attempt',
        details: `Unknown token entered: ${token}`,
      });
      return {
        status: 'INVALID',
        message: 'Invalid Pass: No record found for this token or QR code.',
        token,
      };
    }

    if (app.status === LEAVE_STATUSES.REJECTED) {
      return { status: 'REVOKED', message: 'This leave pass was REJECTED/REVOKED by administration.', application: app, token };
    }
    if (app.status === LEAVE_STATUSES.COMPLETED) {
      return { status: 'ALREADY_USED', message: 'This leave pass has already been used and completed.', application: app, token };
    }
    if (app.status === LEAVE_STATUSES.EXIT_RECORDED) {
      return { status: 'VALID_FOR_RETURN', message: 'Student has already exited campus. Ready to record Return.', application: app, token };
    }
    if (app.status === LEAVE_STATUSES.APPROVED) {
      return { status: 'VALID', message: 'Verified! Student is authorized to leave campus.', application: app, token };
    }
    return { status: 'PENDING_APPROVAL', message: `Leave is still pending (${app.status}). Exit NOT permitted.`, application: app, token };
  },

  /**
   * Scan a QR Pass token via the real backend.
   * The backend decides whether this is an EXIT or RETURN and returns
   * { success, action, message, application }.
   */
  async scanQrPass(token, gate) {
    const resp = await axiosClient.post('/qr/scan', { token, gate });
    return resp.data;
  },

  /**
   * Record Exit at the security gate (mock implementation).
   */
  async recordExit(applicationId, { gate = 'Gate #1 (Main)', guardName = 'Vikram Singh' } = {}) {
    await delay();
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === applicationId);
    if (idx === -1) throw new Error('Application not found');
    const app = apps[idx];
    if (app.status === LEAVE_STATUSES.EXIT_RECORDED || app.exitRecordedAt) {
      throw new Error(`Exit has already been recorded for ${app.studentName}.`);
    }
    if (app.status === LEAVE_STATUSES.COMPLETED) {
      throw new Error('This leave pass has already been used and completed.');
    }
    if (app.status === LEAVE_STATUSES.REJECTED) {
      throw new Error('Cannot record exit: Leave application is rejected.');
    }
    if (app.status !== LEAVE_STATUSES.APPROVED) {
      throw new Error(`Cannot record exit: Leave pass is not fully approved (Current: ${app.status}).`);
    }
    const now = new Date().toISOString();
    app.status = LEAVE_STATUSES.EXIT_RECORDED;
    app.exitRecordedAt = now;
    app.exitGate = gate;
    app.exitSecurityGuard = guardName;
    app.history.push({ stage: 'Exit Recorded', timestamp: now, note: `Campus exit verified and recorded at ${gate} by ${guardName}` });
    apps[idx] = app;
    mockStorage.saveApplications(apps);
    mockStorage.addAuditLog({
      user: guardName,
      role: 'Security Guard',
      action: 'Campus Exit Recorded',
      applicationId: app.id,
      details: `${app.studentName} (${app.studentId}) departed via ${gate}. Token: ${app.leaveToken}`,
    });
    return app;
  },

  /**
   * Record Return at the security gate (mock implementation).
   */
  async recordReturn(applicationId, { gate = 'Gate #1 (Main)', guardName = 'Vikram Singh', remarks = '' } = {}) {
    await delay();
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === applicationId);
    if (idx === -1) throw new Error('Application not found');
    const app = apps[idx];
    if (app.status === LEAVE_STATUSES.COMPLETED || app.returnRecordedAt) {
      throw new Error(`Return has already been recorded for ${app.studentName}.`);
    }
    if (app.status !== LEAVE_STATUSES.EXIT_RECORDED && !app.exitRecordedAt) {
      throw new Error('Cannot record return: Student has not logged an exit from campus yet.');
    }
    const now = new Date().toISOString();
    app.status = LEAVE_STATUSES.COMPLETED;
    app.returnRecordedAt = now;
    app.returnGate = gate;
    app.returnSecurityGuard = guardName;
    app.returnRemarks = remarks || 'Returned safe on time';
    app.history.push({ stage: 'Return Recorded', timestamp: now, note: `Return verified at ${gate} by ${guardName}. ${remarks}` });
    app.history.push({ stage: 'Completed', timestamp: now, note: 'Leave cycle successfully completed.' });
    apps[idx] = app;
    mockStorage.saveApplications(apps);
    mockStorage.addAuditLog({
      user: guardName,
      role: 'Security Guard',
      action: 'Campus Return Recorded',
      applicationId: app.id,
      details: `${app.studentName} (${app.studentId}) returned via ${gate}. Status marked Completed.`,
    });
    return app;
  },

  /**
   * Get Gate Dashboard Metrics (mock implementation).
   */
  async getMetrics() {
    await delay(100);
    const apps = mockStorage.getApplications();
    const today = new Date().toISOString().split('T')[0];
    const outsideCount = apps.filter((a) => a.status === LEAVE_STATUSES.EXIT_RECORDED).length;
    const approvedToday = apps.filter((a) => a.status === LEAVE_STATUSES.APPROVED || a.status === LEAVE_STATUSES.EXIT_RECORDED).length;
    const exitsToday = apps.filter((a) => a.exitRecordedAt && a.exitRecordedAt.startsWith(today)).length;
    const returnsToday = apps.filter((a) => a.returnRecordedAt && a.returnRecordedAt.startsWith(today)).length;
    return { outsideCount, approvedToday, exitsToday, returnsToday, invalidScans: 0 };
  },
};
