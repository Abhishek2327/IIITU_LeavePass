import { mockStorage } from '../mockStorage';
import { LEAVE_STATUSES } from '../../utils/constants';

const delay = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

export const studentApi = {
  async getProfile(studentId) {
    await delay();
    const users = mockStorage.getUsers();
    return users.find((u) => u.studentId === studentId) || users[0];
  },

  async getDashboardSummary(studentId) {
    await delay();
    const apps = mockStorage.getApplications().filter((a) => a.studentId === studentId);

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

    // Active or upcoming leave pass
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
