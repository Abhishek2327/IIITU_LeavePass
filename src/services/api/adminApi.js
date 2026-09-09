import { mockStorage } from '../mockStorage';
import { LEAVE_STATUSES } from '../../utils/constants';

const delay = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

export const adminApi = {
  async getDashboardStats() {
    await delay();
    const users = mockStorage.getUsers();
    const apps = mockStorage.getApplications();

    const totalStudents = users.filter((u) => u.role === 'student').length;
    const totalWardens = users.filter((u) => u.role === 'warden' || u.role === 'head_warden').length;
    const securityGuards = users.filter((u) => u.role === 'security').length;

    const activeLeaves = apps.filter((a) =>
      [LEAVE_STATUSES.APPROVED, LEAVE_STATUSES.EXIT_RECORDED].includes(a.status)
    ).length;

    const pendingApplications = apps.filter((a) =>
      [
        LEAVE_STATUSES.PENDING_PARENT,
        LEAVE_STATUSES.PARENT_VERIFIED,
        LEAVE_STATUSES.PENDING_WARDEN,
        LEAVE_STATUSES.PENDING_HEAD_WARDEN,
      ].includes(a.status)
    ).length;

    const completedLeaves = apps.filter((a) => a.status === LEAVE_STATUSES.COMPLETED).length;

    return {
      totalStudents: totalStudents + 420, // realistic college base + seed
      totalWardens,
      securityGuards,
      activeLeaves,
      pendingApplications,
      completedLeaves: completedLeaves + 86,
    };
  },

  async getUsers(role = null) {
    await delay();
    const users = mockStorage.getUsers();
    if (role && role !== 'All') {
      return users.filter((u) => u.role === role);
    }
    return users;
  },

  async saveUser(userData) {
    await delay();
    const users = mockStorage.getUsers();
    if (userData.id) {
      const idx = users.findIndex((u) => u.id === userData.id);
      if (idx !== -1) {
        users[idx] = { ...users[idx], ...userData };
      }
    } else {
      const newUser = {
        id: `u-${Date.now()}`,
        status: 'Active',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        ...userData,
      };
      users.push(newUser);
    }
    mockStorage.saveUsers(users);
    return users;
  },

  async toggleUserStatus(userId) {
    await delay();
    const users = mockStorage.getUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx !== -1) {
      users[idx].status = users[idx].status === 'Active' ? 'Inactive' : 'Active';
      mockStorage.saveUsers(users);
      return users[idx];
    }
    throw new Error('User not found');
  },

  async getHostels() {
    await delay();
    return mockStorage.getHostels();
  },

  async saveHostel(hostelData) {
    await delay();
    const hostels = mockStorage.getHostels();
    if (hostelData.id) {
      const idx = hostels.findIndex((h) => h.id === hostelData.id);
      if (idx !== -1) {
        hostels[idx] = { ...hostels[idx], ...hostelData };
      }
    } else {
      const newHostel = {
        id: `H${Date.now()}`,
        ...hostelData,
      };
      hostels.push(newHostel);
    }
    mockStorage.saveHostels(hostels);
    return hostels;
  },

  async getPermissions() {
    await delay();
    return mockStorage.getPermissions();
  },

  async updatePermission(permissionId, roleKey, value) {
    await delay();
    const perms = mockStorage.getPermissions();
    const idx = perms.findIndex((p) => p.id === permissionId);
    if (idx !== -1) {
      perms[idx][roleKey] = value;
      mockStorage.savePermissions(perms);
    }
    return perms;
  },

  async getAuditLogs() {
    await delay();
    return mockStorage.getAuditLogs();
  },

  async getReportsData() {
    await delay();
    return {
      monthlyTrends: [
        { month: 'Apr', total: 45, approved: 40, rejected: 5 },
        { month: 'May', total: 58, approved: 52, rejected: 6 },
        { month: 'Jun', total: 32, approved: 29, rejected: 3 },
        { month: 'Jul', total: 78, approved: 70, rejected: 8 },
        { month: 'Aug', total: 95, approved: 86, rejected: 9 },
        { month: 'Sep', total: 64, approved: 58, rejected: 6 },
      ],
      leaveTypesDistribution: [
        { type: 'Home Visit', count: 185, percent: 52, color: 'bg-blue-600' },
        { type: 'Medical', count: 68, percent: 19, color: 'bg-emerald-500' },
        { type: 'Academic', count: 52, percent: 15, color: 'bg-purple-600' },
        { type: 'Emergency', count: 32, percent: 9, color: 'bg-amber-500' },
        { type: 'Other', count: 18, percent: 5, color: 'bg-slate-500' },
      ],
      hostelComparison: [
        { name: 'Aryabhata Boys Hostel', active: 18, completed: 92, returnRate: '98.5%' },
        { name: 'Gargi Girls Hostel', active: 14, completed: 86, returnRate: '99.1%' },
        { name: 'Tagore Hall', active: 12, completed: 64, returnRate: '97.8%' },
        { name: 'Ramanujan Hall', active: 8, completed: 45, returnRate: '98.0%' },
      ],
    };
  },
};
