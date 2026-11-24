import axiosClient from './axiosClient';
import { leaveApi } from './leaveApi';
import { LEAVE_STATUSES } from '../../utils/constants';

/**
 * Helper to extract a clean error with HTTP status from Axios errors.
 */
function toApiError(err, fallbackMessage) {
  const message =
    err.response?.data?.message ||
    (!err.response
      ? 'Backend parent service is unreachable. Please verify that the API server is running.'
      : err.message || fallbackMessage);
  const error = new Error(message);
  error.status = err.response?.status;
  error.response = err.response;
  return error;
}

export const realParentApi = {
  /**
   * Build the Parent Dashboard summary from real backend endpoints:
   * - GET /api/auth/me (authenticated parent profile)
   * - GET /api/leaves (parent-scoped leave applications)
   * - GET /api/parent/verification-requests (pending OTP verification requests)
   */
  async getDashboardSummary() {
    try {
      const [meRes, allApps, pendingRes] = await Promise.all([
        axiosClient.get('/auth/me'),
        leaveApi.getApplications(),
        axiosClient.get('/parent/verification-requests'),
      ]);

      const parent = meRes.data?.data?.user || null;

      const pendingRequests = Array.isArray(pendingRes.data?.data)
        ? pendingRes.data.data
        : [];

      const firstApp = allApps[0] || pendingRequests[0] || null;
      const primaryStudent = firstApp
        ? {
            name: firstApp.studentName,
            studentId: firstApp.studentId,
            rollNumber: firstApp.studentId,
            hostel: firstApp.hostel,
            room: firstApp.room,
          }
        : null;

      const total = allApps.length;
      const pendingParent = pendingRequests.length;
      const currentlyOutside = allApps.filter(
        (a) =>
          a.status === LEAVE_STATUSES.EXIT_RECORDED ||
          (Boolean(a.exitRecordedAt) && !a.returnRecordedAt)
      ).length;
      const completed = allApps.filter(
        (a) =>
          a.status === LEAVE_STATUSES.COMPLETED ||
          a.status === LEAVE_STATUSES.RETURNED
      ).length;

      const recentMovements = allApps.slice(0, 5).map((app) => ({
        ...app,
        id: app.applicationId || app._id || app.id,
      }));

      return {
        parent,
        primaryStudent,
        students: primaryStudent ? [primaryStudent] : [],
        stats: {
          total,
          pendingParent,
          currentlyOutside,
          completed,
        },
        pendingRequests,
        recentMovements,
      };
    } catch (err) {
      throw toApiError(err, 'Failed to load parent dashboard summary');
    }
  },

  /**
   * List pending parent verification requests from GET /api/parent/verification-requests.
   */
  async getVerificationRequests() {
    try {
      const res = await axiosClient.get('/parent/verification-requests');
      if (res.data?.success && Array.isArray(res.data?.data)) {
        return res.data.data;
      }
      throw new Error(res.data?.message || 'Failed to fetch verification requests');
    } catch (err) {
      throw toApiError(err, 'Failed to fetch verification requests');
    }
  },

  /**
   * Approve / reject a leave request after OTP verification.
   */
  async respondToRequest({ applicationId, decision, remarks, otp, otpVerified }) {
    try {
      const res = await axiosClient.post(
        `/parent/verification-requests/${applicationId}/verify-otp`,
        { decision, remarks, otp, otpVerified }
      );
      return res.data?.data;
    } catch (err) {
      throw toApiError(err, 'Failed to verify OTP');
    }
  },

  /**
   * Retrieve the OTP for a pending request.
   */
  async getOtp(applicationId) {
    try {
      const res = await axiosClient.get(`/parent/verification-requests/${applicationId}/otp`);
      return res.data;
    } catch (err) {
      throw toApiError(err, 'Failed to retrieve OTP');
    }
  },

  /**
   * Resend OTP respecting cooldown.
   */
  async resendOtp(applicationId) {
    try {
      const res = await axiosClient.post(
        `/parent/verification-requests/${applicationId}/resend-otp`
      );
      return res.data;
    } catch (err) {
      throw toApiError(err, 'Failed to resend OTP');
    }
  },
};
