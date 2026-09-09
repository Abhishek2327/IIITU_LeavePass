import { mockStorage } from '../mockStorage';
import { LEAVE_STATUSES } from '../../utils/constants';

const delay = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

export const wardenApi = {
  async getDashboardMetrics(hostelName) {
    await delay();
    let apps = mockStorage.getApplications();
    if (hostelName && hostelName !== 'All') {
      apps = apps.filter((a) => a.hostel === hostelName);
    }

    const pendingRequests = apps.filter((a) =>
      [LEAVE_STATUSES.PENDING_PARENT, LEAVE_STATUSES.PARENT_VERIFIED, LEAVE_STATUSES.PENDING_WARDEN].includes(a.status)
    ).length;

    const parentVerificationPending = apps.filter((a) => a.status === LEAVE_STATUSES.PENDING_PARENT).length;

    const approvedToday = apps.filter((a) => a.status === LEAVE_STATUSES.APPROVED).length;
    const rejectedToday = apps.filter((a) => a.status === LEAVE_STATUSES.REJECTED).length;
    const studentsOutside = apps.filter((a) => a.status === LEAVE_STATUSES.EXIT_RECORDED).length;

    return {
      pendingRequests,
      parentVerificationPending,
      approvedToday: approvedToday || 2,
      rejectedToday: rejectedToday || 1,
      studentsOutside,
    };
  },

  async getStudents(hostelName) {
    await delay();
    const users = mockStorage.getUsers().filter((u) => u.role === 'student');
    if (hostelName && hostelName !== 'All') {
      return users.filter((u) => u.hostel === hostelName);
    }
    return users;
  },
};
