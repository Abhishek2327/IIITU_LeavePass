import { leaveApi } from './leaveApi';
import { authApi } from './authApi';
import { LEAVE_STATUSES } from '../../utils/constants';

export const studentApi = {
  /**
   * Fetch authenticated student's profile information.
   */
  async getProfile() {
    return await authApi.getMe();
  },

  /**
   * Retrieves dashboard summary metrics, recent applications, and active leave pass
   * directly from real backend database via GET /api/leaves.
   * Zero mock fallback.
   */
  async getDashboardSummary() {
    const apps = await leaveApi.getApplications();

    const total = apps.length;
    const pending = apps.filter((a) =>
      [
        LEAVE_STATUSES.PENDING_PARENT,
        LEAVE_STATUSES.PARENT_VERIFIED,
        LEAVE_STATUSES.PENDING_WARDEN,
        LEAVE_STATUSES.PENDING_HEAD_WARDEN,
      ].includes(a.status)
    ).length;

    const approved = apps.filter((a) => a.status === LEAVE_STATUSES.APPROVED).length;
    const rejected = apps.filter((a) => a.status === LEAVE_STATUSES.REJECTED).length;
    const active = apps.filter((a) =>
      [LEAVE_STATUSES.APPROVED, LEAVE_STATUSES.EXIT_RECORDED].includes(a.status)
    ).length;

    // Active or currently ongoing leave pass
    const activeLeave = apps.find(
      (a) => a.status === LEAVE_STATUSES.APPROVED || a.status === LEAVE_STATUSES.EXIT_RECORDED
    );

    return {
      stats: { total, pending, approved, rejected, active },
      recentApplications: apps.slice(0, 5),
      activeLeave: activeLeave || null,
    };
  },
};
