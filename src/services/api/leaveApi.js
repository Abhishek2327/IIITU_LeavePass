import axiosClient from './axiosClient';
import { mockStorage } from '../mockStorage';
import { LEAVE_STATUSES } from '../../utils/constants';

export const leaveApi = {
  /**
   * Fetch all leave applications with optional filtering.
   * Authenticated student requests are automatically scoped by backend to req.user._id.
   * Zero mock fallback.
   */
  async getApplications(filters = {}) {
    try {
      const res = await axiosClient.get('/leaves', { params: filters });
      if (res.data?.success && Array.isArray(res.data?.data)) {
        // Synchronize local mock cache for backward-compatible read-only access if needed
        mockStorage.saveApplications(res.data.data);
        return res.data.data;
      }
      throw new Error(res.data?.message || 'Failed to retrieve leave applications');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (!err.response
          ? 'Backend leave service is unreachable. Please verify that the API server is running.'
          : err.message || 'Error fetching applications');
      const error = new Error(message);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },

  /**
   * Fetch a single application by ID (applicationId or Mongo _id).
   * Backend enforces ownership checks (student can only access their own).
   * Zero mock fallback.
   */
  async getApplicationById(id) {
    try {
      const res = await axiosClient.get(`/leaves/${id}`);
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
      throw new Error(res.data?.message || `Application ${id} not found`);
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (!err.response
          ? 'Backend leave service is unreachable. Please verify that the API server is running.'
          : err.message || `Application ${id} not found`);
      const error = new Error(message);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },

  /**
   * Create a new leave application (POST /api/leaves).
   * Identity is strictly derived from the authenticated student session.
   * Zero mock fallback.
   */
  async createLeaveApplication(data) {
    try {
      const payload = {
        leaveType: data.leaveType || 'Home Visit',
        startDate: data.startDate,
        startTime: data.startTime || '08:00',
        endDate: data.endDate,
        expectedReturnTime: data.expectedReturnTime || '20:00',
        destination: data.destination ? data.destination.trim() : '',
        reason: data.reason ? data.reason.trim() : '',
        parentName: data.parentName ? data.parentName.trim() : '',
        parentPhone: data.parentPhone ? data.parentPhone.trim() : '',
        supportingDoc: data.supportingDoc || data.supportingDocName || null,
        isDraft: !!data.isDraft,
      };

      if (data.hostel) payload.hostel = data.hostel;
      if (data.room) payload.room = data.room;

      const res = await axiosClient.post('/leaves', payload);
      if (res.data?.success && res.data?.data) {
        const created = res.data.data;
        // Keep mock storage synchronized for offline tools
        const apps = mockStorage.getApplications();
        apps.unshift(created);
        mockStorage.saveApplications(apps);
        return created;
      }
      throw new Error(res.data?.message || 'Failed to create leave application');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (!err.response
          ? 'Backend leave service is unreachable. Please verify that the API server is running.'
          : err.message || 'Failed to submit leave application');
      const error = new Error(message);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },

  /**
   * Parent Verification step (simulated for parent/warden workflow until future phase)
   */
  async verifyParent(id, { method = 'Phone Call', notes = '', verifiedBy = 'Warden' } = {}) {
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === id || a.applicationId === id);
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

    if (!app.history) app.history = [];
    app.history.push({
      stage: 'Parent Verification',
      timestamp: app.parentVerifiedAt,
      note: `Verified via ${method} by ${verifiedBy}. ${notes}`.trim(),
    });

    apps[idx] = app;
    mockStorage.saveApplications(apps);
    return app;
  },

  /**
   * Warden Approval step (simulated for warden workflow until future phase)
   */
  async approveByWarden(id, { remarks = 'Recommended for approval', approvedBy = 'Rajesh Kumar' } = {}) {
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === id || a.applicationId === id);
    if (idx === -1) throw new Error('Application not found');

    const app = apps[idx];
    if (app.status === LEAVE_STATUSES.REJECTED) {
      throw new Error('Cannot approve a rejected application.');
    }

    app.status = LEAVE_STATUSES.PENDING_HEAD_WARDEN;
    app.wardenApprovedAt = new Date().toISOString();
    app.wardenApprovedBy = approvedBy;
    app.wardenRemarks = remarks;

    if (!app.history) app.history = [];
    app.history.push({
      stage: 'Warden Approval',
      timestamp: app.wardenApprovedAt,
      note: `Approved by ${approvedBy}: ${remarks}`,
    });

    apps[idx] = app;
    mockStorage.saveApplications(apps);
    return app;
  },

  /**
   * Head Warden Final Approval (simulated for head warden workflow until future phase)
   */
  async finalApproveByHeadWarden(id, { remarks = 'Approved. Obey hostel return curfew.', approvedBy = 'Dr. Sunita Verma' } = {}) {
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === id || a.applicationId === id);
    if (idx === -1) throw new Error('Application not found');

    const app = apps[idx];
    const now = new Date().toISOString();

    app.status = LEAVE_STATUSES.APPROVED;
    app.headWardenApprovedAt = now;
    app.headWardenApprovedBy = approvedBy;
    app.headWardenRemarks = remarks;

    apps[idx] = app;
    mockStorage.saveApplications(apps);
    return app;
  },

  /**
   * Reject an application with mandatory remarks
   */
  async rejectApplication(id, { reason, rejectedBy = 'Authority', role = 'Warden' }) {
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === id || a.applicationId === id);
    if (idx === -1) throw new Error('Application not found');

    const app = apps[idx];
    const now = new Date().toISOString();

    app.status = LEAVE_STATUSES.REJECTED;
    app.rejectedAt = now;
    app.rejectedBy = `${rejectedBy} (${role})`;
    app.rejectionReason = reason || 'Leave criteria not met';

    if (!app.history) app.history = [];
    app.history.push({
      stage: 'Rejected',
      timestamp: now,
      note: `Rejected by ${rejectedBy} (${role}): ${app.rejectionReason}`,
    });

    apps[idx] = app;
    mockStorage.saveApplications(apps);
    return app;
  },
};
