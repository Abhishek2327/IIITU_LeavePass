import axiosClient from './axiosClient';
import { mockStorage } from '../mockStorage';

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
   * Parent Verification step (POST /api/leaves/:id/verify-parent)
   */
  async verifyParent(id, { method = 'Phone Call', notes = '' } = {}) {
    try {
      const res = await axiosClient.post(`/leaves/${id}/verify-parent`, { method, notes });
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
      throw new Error(res.data?.message || 'Failed to verify parent consent');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (!err.response
          ? 'Backend leave service is unreachable. Please verify that the API server is running.'
          : err.message || 'Failed to verify parent consent');
      const error = new Error(message);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },

  /**
   * Warden Approval step (POST /api/leaves/:id/approve-warden)
   */
  async approveByWarden(id, { remarks = 'Recommended for approval' } = {}) {
    try {
      const res = await axiosClient.post(`/leaves/${id}/approve-warden`, { remarks });
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
      throw new Error(res.data?.message || 'Failed to approve leave application');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (!err.response
          ? 'Backend leave service is unreachable. Please verify that the API server is running.'
          : err.message || 'Failed to approve leave application');
      const error = new Error(message);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },

  /**
   * Head Warden Final Approval (POST /api/leaves/:id/approve-head-warden)
   */
  async finalApproveByHeadWarden(id, { remarks = 'Approved. Obey hostel return curfew.' } = {}) {
    try {
      const res = await axiosClient.post(`/leaves/${id}/approve-head-warden`, { remarks });
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
      throw new Error(res.data?.message || 'Failed to grant final approval');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (!err.response
          ? 'Backend leave service is unreachable. Please verify that the API server is running.'
          : err.message || 'Failed to grant final approval');
      const error = new Error(message);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },

  /**
   * Reject an application with mandatory remarks (POST /api/leaves/:id/reject)
   */
  async rejectApplication(id, { reason } = {}) {
    try {
      const res = await axiosClient.post(`/leaves/${id}/reject`, { reason });
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
      throw new Error(res.data?.message || 'Failed to reject leave application');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        (!err.response
          ? 'Backend leave service is unreachable. Please verify that the API server is running.'
          : err.message || 'Failed to reject leave application');
      const error = new Error(message);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },
};
