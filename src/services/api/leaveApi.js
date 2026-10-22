import { mockStorage } from '../mockStorage';
import { LEAVE_STATUSES } from '../../utils/constants';
import { generateId, generateLeaveToken } from '../../utils/helpers';

const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));

export const leaveApi = {
  /**
   * Fetch all leave applications with optional filtering
   */
  async getApplications(filters = {}) {
    await delay();
    let apps = mockStorage.getApplications();

    if (filters.studentId) {
      apps = apps.filter((a) => a.studentId === filters.studentId);
    }
    if (filters.status && filters.status !== 'All') {
      apps = apps.filter((a) => a.status === filters.status);
    }
    if (filters.hostel && filters.hostel !== 'All') {
      apps = apps.filter((a) => a.hostel === filters.hostel);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      apps = apps.filter(
        (a) =>
          a.id.toLowerCase().includes(q) ||
          a.studentName?.toLowerCase().includes(q) ||
          a.studentId?.toLowerCase().includes(q) ||
          a.leaveType?.toLowerCase().includes(q) ||
          a.destination?.toLowerCase().includes(q)
      );
    }

    // Sort newest first
    return apps.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  },

  /**
   * Fetch a single application by ID
   */
  async getApplicationById(id) {
    await delay(120);
    const apps = mockStorage.getApplications();
    const app = apps.find((a) => a.id === id);
    if (!app) throw new Error(`Application ${id} not found`);
    return app;
  },

  /**
   * Create a new leave application
   */
  async createLeaveApplication(data) {
    await delay();
    const apps = mockStorage.getApplications();
    const currentUser = mockStorage.getCurrentUser();

    const newApp = {
      id: generateId('LA-2026'),
      studentId: data.studentId || currentUser?.studentId || '22BCE1045',
      studentName: data.studentName || currentUser?.name || 'Aarav Sharma',
      hostel: data.hostel || currentUser?.hostel || 'Aryabhata Boys Hostel',
      room: data.room || currentUser?.room || 'B-204',
      leaveType: data.leaveType || 'Home Visit',
      startDate: data.startDate,
      startTime: data.startTime || '08:00',
      endDate: data.endDate,
      expectedReturnTime: data.expectedReturnTime || '20:00',
      destination: data.destination,
      reason: data.reason,
      parentName: data.parentName || currentUser?.parentName || 'Parent',
      parentPhone: data.parentPhone || currentUser?.parentPhone || '9876543210',
      supportingDoc: data.supportingDoc || null,
      status: data.isDraft ? LEAVE_STATUSES.DRAFT : LEAVE_STATUSES.PENDING_PARENT,
      submittedAt: new Date().toISOString(),
      history: [
        {
          stage: data.isDraft ? 'Draft Saved' : 'Application Submitted',
          timestamp: new Date().toISOString(),
          note: data.isDraft ? 'Draft saved by student' : 'Submitted by student for parent verification',
        },
      ],
    };

    apps.unshift(newApp);
    mockStorage.saveApplications(apps);

    mockStorage.addAuditLog({
      user: newApp.studentName,
      role: 'Student',
      action: data.isDraft ? 'Draft Saved' : 'New Leave Application Submitted',
      applicationId: newApp.id,
      details: `${newApp.leaveType} leave applied from ${newApp.startDate} to ${newApp.endDate}`,
    });

    return newApp;
  },

  /**
   * Parent Verification step (simulated via call or OTP)
   */
  async verifyParent(id, { method = 'Phone Call', notes = '', verifiedBy = 'Warden' } = {}) {
    await delay();
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Application not found');

    const app = apps[idx];
    if (app.status === LEAVE_STATUSES.REJECTED) {
      throw new Error('Cannot verify parent consent on an already rejected application.');
    }

    app.status = LEAVE_STATUSES.PARENT_VERIFIED;
    app.parentVerifiedAt = new Date().toISOString();
    app.parentVerificationMethod = method;
    app.parentVerifiedBy = verifiedBy;
    app.parentVerificationNotes = notes || 'Parent verbal consent verified.';

    app.history.push({
      stage: 'Parent Verification',
      timestamp: app.parentVerifiedAt,
      note: `Verified via ${method} by ${verifiedBy}. ${notes}`,
    });

    apps[idx] = app;
    mockStorage.saveApplications(apps);

    mockStorage.addAuditLog({
      user: verifiedBy,
      role: 'Warden',
      action: 'Parent Verified',
      applicationId: app.id,
      details: `Verified guardian ${app.parentName} (${app.parentPhone}) via ${method}`,
    });

    return app;
  },

  /**
   * Warden Approval step -> forwards to Head Warden
   */
  async approveByWarden(id, { remarks = 'Recommended for approval', approvedBy = 'Rajesh Kumar' } = {}) {
    await delay();
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Application not found');

    const app = apps[idx];
    if (app.status === LEAVE_STATUSES.REJECTED) {
      throw new Error('Cannot approve a rejected application.');
    }
    if (!app.parentVerifiedAt && app.status === LEAVE_STATUSES.PENDING_PARENT) {
      throw new Error('Parent verification must be completed before Warden recommendation.');
    }

    app.status = LEAVE_STATUSES.PENDING_HEAD_WARDEN;
    app.wardenApprovedAt = new Date().toISOString();
    app.wardenApprovedBy = approvedBy;
    app.wardenRemarks = remarks;

    app.history.push({
      stage: 'Warden Approval',
      timestamp: app.wardenApprovedAt,
      note: `Approved by ${approvedBy}: ${remarks}`,
    });

    apps[idx] = app;
    mockStorage.saveApplications(apps);

    mockStorage.addAuditLog({
      user: approvedBy,
      role: 'Warden',
      action: 'Warden Approval Granted',
      applicationId: app.id,
      details: `Forwarded to Head Warden. Remarks: ${remarks}`,
    });

    return app;
  },

  /**
   * Head Warden Final Approval -> generates Leave Pass & unique Token
   */
  async finalApproveByHeadWarden(id, { remarks = 'Approved. Obey hostel return curfew.', approvedBy = 'Dr. Sunita Verma' } = {}) {
    await delay();
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Application not found');

    const app = apps[idx];
    if (app.status === LEAVE_STATUSES.REJECTED) {
      throw new Error('Cannot approve a rejected application.');
    }
    if (app.status !== LEAVE_STATUSES.PENDING_HEAD_WARDEN && !app.wardenApprovedAt) {
      throw new Error('Warden recommendation is required prior to final Head Warden approval.');
    }

    const token = generateLeaveToken();
    const now = new Date().toISOString();

    app.status = LEAVE_STATUSES.APPROVED;
    app.headWardenApprovedAt = now;
    app.headWardenApprovedBy = approvedBy;
    app.headWardenRemarks = remarks;
    app.leaveToken = token;
    app.tokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    app.history.push({
      stage: 'Head Warden Approval',
      timestamp: now,
      note: `Final Approval granted by ${approvedBy}: ${remarks}`,
    });
    app.history.push({
      stage: 'Leave Pass Generated',
      timestamp: new Date().toISOString(),
      note: `Digital Pass issued with secure Token: ${token}`,
    });

    apps[idx] = app;
    mockStorage.saveApplications(apps);

    mockStorage.addAuditLog({
      user: approvedBy,
      role: 'Head Warden',
      action: 'Final Approval & Pass Issued',
      applicationId: app.id,
      details: `Leave Pass generated with token ${token}`,
    });

    return app;
  },

  /**
   * Reject an application with mandatory remarks
   */
  async rejectApplication(id, { reason, rejectedBy = 'Authority', role = 'Warden' }) {
    await delay();
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Application not found');

    const app = apps[idx];
    if (app.status === LEAVE_STATUSES.COMPLETED) {
      throw new Error('Cannot reject an already completed leave cycle.');
    }
    if (app.status === LEAVE_STATUSES.EXIT_RECORDED) {
      throw new Error('Cannot reject application while student is already off campus.');
    }
    const now = new Date().toISOString();

    app.status = LEAVE_STATUSES.REJECTED;
    app.rejectedAt = now;
    app.rejectedBy = `${rejectedBy} (${role})`;
    app.rejectionReason = reason || 'Leave criteria not met';

    app.history.push({
      stage: 'Rejected',
      timestamp: now,
      note: `Rejected by ${rejectedBy} (${role}): ${app.rejectionReason}`,
    });

    apps[idx] = app;
    mockStorage.saveApplications(apps);

    mockStorage.addAuditLog({
      user: rejectedBy,
      role: role,
      action: 'Application Rejected',
      applicationId: app.id,
      details: `Rejected. Reason: ${app.rejectionReason}`,
    });

    return app;
  },
};
