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
   * List all parent-scoped leave applications from GET /api/leaves with optional filters.
   */
  async getAllRequests(filters = {}) {
    try {
      let apps = await leaveApi.getApplications();

      if (filters.status && filters.status !== 'All') {
        if (filters.status === 'Pending Action') {
          apps = apps.filter((a) => a.status === LEAVE_STATUSES.PENDING_PARENT);
        } else if (filters.status === 'Verified') {
          apps = apps.filter(
            (a) =>
              a.parentVerifiedAt ||
              [
                LEAVE_STATUSES.PARENT_VERIFIED,
                LEAVE_STATUSES.PENDING_HEAD_WARDEN,
                LEAVE_STATUSES.APPROVED,
                LEAVE_STATUSES.EXIT_RECORDED,
                LEAVE_STATUSES.RETURNED,
                LEAVE_STATUSES.COMPLETED,
              ].includes(a.status)
          );
        } else {
          apps = apps.filter((a) => a.status === filters.status);
        }
      }

      if (filters.leaveType && filters.leaveType !== 'All') {
        apps = apps.filter((a) => a.leaveType === filters.leaveType);
      }

      if (filters.search) {
        const q = filters.search.toLowerCase();
        apps = apps.filter(
          (a) =>
            (a.applicationId || a.id || '').toLowerCase().includes(q) ||
            a.studentName?.toLowerCase().includes(q) ||
            a.studentId?.toLowerCase().includes(q) ||
            a.destination?.toLowerCase().includes(q) ||
            a.reason?.toLowerCase().includes(q)
        );
      }

      return apps.map((a) => ({
        ...a,
        id: a.applicationId || a.id || a._id,
      }));
    } catch (err) {
      throw toApiError(err, 'Failed to fetch parent leave requests');
    }
  },

  /**
   * Fetch a single leave application by ID via GET /api/leaves/:id.
   * Backend enforces guardian-student ownership (403 Forbidden if unlinked).
   */
  async getRequestById(applicationId) {
    try {
      const app = await leaveApi.getApplicationById(applicationId);
      return {
        ...app,
        id: app.applicationId || app.id || app._id,
      };
    } catch (err) {
      throw toApiError(err, 'Failed to load leave application');
    }
  },

  /**
   * Fetch currently active leaves outside campus (status === Exit Recorded) from GET /api/leaves.
   */
  async getActiveLeaves() {
    try {
      const apps = await leaveApi.getApplications();
      const now = Date.now();
      return apps
        .filter(
          (a) =>
            a.status === LEAVE_STATUSES.EXIT_RECORDED ||
            (Boolean(a.exitRecordedAt) && !a.returnRecordedAt)
        )
        .map((a) => {
          const returnTime = a.expectedReturnTime || '20:00';
          const deadline = new Date(`${a.endDate}T${returnTime}:00`);
          const diffMs = deadline.getTime() - now;
          const isOverdue = !Number.isNaN(diffMs) && diffMs < 0;
          const absHours = Math.max(1, Math.round(Math.abs(diffMs) / (1000 * 60 * 60)));
          const remainingText = Number.isNaN(diffMs)
            ? 'Active Outside'
            : isOverdue
            ? `Overdue by ${absHours}h`
            : absHours >= 24
            ? `${Math.floor(absHours / 24)}d ${absHours % 24}h remaining`
            : `${absHours}h remaining`;

          return {
            ...a,
            id: a.applicationId || a.id || a._id,
            isOverdue,
            remainingText,
          };
        });
    } catch (err) {
      throw toApiError(err, 'Failed to load active leaves');
    }
  },

  /**
   * Build real-time parent notifications from authenticated parent's MongoDB leave history.
   */
  async getNotifications() {
    try {
      const apps = await leaveApi.getApplications();
      let readIds = [];
      try {
        readIds = JSON.parse(localStorage.getItem('lam_parent_read_notifications') || '[]');
      } catch {
        readIds = [];
      }
      const readSet = new Set(Array.isArray(readIds) ? readIds : []);

      const items = [];
      for (const app of apps) {
        const appId = app.applicationId || app.id || app._id;
        const history = Array.isArray(app.history) ? app.history : [];
        if (history.length === 0) {
          items.push({
            id: `${appId}-status`,
            type:
              app.status === LEAVE_STATUSES.PENDING_PARENT
                ? 'verification_request'
                : 'head_warden_decision',
            title: `${app.leaveType} — ${app.status}`,
            message: `${app.studentName} (${app.studentId}) • ${app.destination}`,
            timestamp: app.updatedAt || app.submittedAt || app.createdAt,
            link: `/parent/verification-requests/${appId}`,
            read: readSet.has(`${appId}-status`),
          });
        } else {
          history.forEach((h, idx) => {
            const notifId = `${appId}-h-${idx}`;
            let type = 'verification_request';
            if (h.stage?.includes('Parent')) type = 'parent_approved';
            else if (h.stage?.includes('Warden') && !h.stage?.includes('Head')) type = 'warden_approval';
            else if (h.stage?.includes('Head Warden')) type = 'head_warden_decision';
            else if (h.stage?.includes('Exit')) type = 'student_exit';
            else if (h.stage?.includes('Return')) type = 'student_return';
            else if (h.stage?.includes('Rejected')) type = 'parent_rejected';

            items.push({
              id: notifId,
              type,
              title: `${h.stage} (${appId})`,
              message: h.note || `${app.studentName} — ${app.leaveType} to ${app.destination}`,
              timestamp: h.timestamp || app.updatedAt || app.createdAt,
              link: `/parent/verification-requests/${appId}`,
              read: readSet.has(notifId),
            });
          });
        }
      }

      return items.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
    } catch (err) {
      throw toApiError(err, 'Failed to load notifications');
    }
  },

  async markNotificationAsRead(notificationId) {
    let readIds = [];
    try {
      readIds = JSON.parse(localStorage.getItem('lam_parent_read_notifications') || '[]');
    } catch {
      readIds = [];
    }
    const next = Array.from(new Set([...(Array.isArray(readIds) ? readIds : []), notificationId]));
    localStorage.setItem('lam_parent_read_notifications', JSON.stringify(next));
    return { success: true };
  },

  async markAllNotificationsAsRead(notificationIds = []) {
    let readIds = [];
    try {
      readIds = JSON.parse(localStorage.getItem('lam_parent_read_notifications') || '[]');
    } catch {
      readIds = [];
    }
    const next = Array.from(
      new Set([...(Array.isArray(readIds) ? readIds : []), ...notificationIds])
    );
    localStorage.setItem('lam_parent_read_notifications', JSON.stringify(next));
    return { success: true };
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
