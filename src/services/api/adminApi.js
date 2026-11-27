import axiosClient from './axiosClient';
import { mockStorage } from '../mockStorage';

const delay = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

export const adminApi = {
  async getDashboardStats() {
    const res = await axiosClient.get('/admin/dashboard-stats');
    if (res.data?.success && res.data?.data) {
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to load dashboard statistics');
  },

  async getUsers(role = null) {
    const res = await axiosClient.get('/admin/users', {
      params: role && role !== 'All' ? { role } : undefined,
    });
    if (res.data?.success && Array.isArray(res.data?.data)) {
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to load users');
  },

  async saveUser(userData) {
    const res = userData.id
      ? await axiosClient.put(`/admin/users/${userData.id}`, userData)
      : await axiosClient.post('/admin/users', userData);
    if (res.data?.success) {
      window.dispatchEvent(new CustomEvent('lam_storage_change'));
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to save user');
  },

  async toggleUserStatus(userId) {
    const res = await axiosClient.patch(`/admin/users/${userId}/toggle-status`);
    if (res.data?.success) {
      window.dispatchEvent(new CustomEvent('lam_storage_change'));
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to toggle user status');
  },

  async getHostels() {
    const res = await axiosClient.get('/admin/hostels');
    if (res.data?.success && Array.isArray(res.data?.data)) {
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to load hostels');
  },

  async parseBulkStudentPdf({ file, hostelId, academicYear, onUploadProgress }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('hostelId', hostelId);
    formData.append('academicYear', academicYear);

    const res = await axiosClient.post('/admin/students/bulk-import/parse', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    if (res.data?.success && res.data?.data) {
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to parse student PDF');
  },

  async validateBulkStudents({ records, hostelId, academicYear }) {
    const res = await axiosClient.post('/admin/students/bulk-import/validate', {
      records,
      hostelId,
      academicYear,
    });
    if (res.data?.success && res.data?.data) {
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to validate records');
  },

  async confirmBulkStudentImport({ records, hostelId, academicYear, originalFilename, idempotencyKey }) {
    const res = await axiosClient.post('/admin/students/bulk-import/confirm', {
      records,
      hostelId,
      academicYear,
      originalFilename,
      idempotencyKey,
    });
    if (res.data?.success && res.data?.data) {
      window.dispatchEvent(new CustomEvent('lam_storage_change'));
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Bulk import failed');
  },

  async getImportHistory() {
    const res = await axiosClient.get('/admin/students/bulk-import/history');
    if (res.data?.success && Array.isArray(res.data?.data)) {
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to load import history');
  },

  async deactivateStudent(studentId, { reason, remarks }) {
    const res = await axiosClient.post(`/admin/students/${studentId}/deactivate`, {
      reason,
      remarks,
    });
    if (res.data?.success) {
      window.dispatchEvent(new CustomEvent('lam_storage_change'));
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to deactivate student');
  },

  async reactivateStudent(studentId, { hostel, room, remarks }) {
    const res = await axiosClient.post(`/admin/students/${studentId}/reactivate`, {
      hostel,
      room,
      remarks,
    });
    if (res.data?.success) {
      window.dispatchEvent(new CustomEvent('lam_storage_change'));
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to reactivate student');
  },

  async bulkDeactivateStudents({ studentIds, reason, remarks, confirmed = true }) {
    const res = await axiosClient.post('/admin/students/bulk-deactivate', {
      studentIds,
      reason,
      remarks,
      confirmed,
    });
    if (res.data?.success) {
      window.dispatchEvent(new CustomEvent('lam_storage_change'));
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Bulk deactivation failed');
  },

  async deleteStudent(studentId, { reason = 'Deleted by Administrator', remarks = '' } = {}) {
    const res = await axiosClient.delete(`/admin/students/${studentId}`, {
      data: { reason, remarks },
    });
    if (res.data?.success) {
      window.dispatchEvent(new CustomEvent('lam_storage_change'));
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Failed to delete student');
  },

  async bulkDeleteStudents({ studentIds, reason = 'Deleted by Administrator', remarks = '', confirmed = true }) {
    const res = await axiosClient.post('/admin/students/bulk-delete', {
      studentIds,
      reason,
      remarks,
      confirmed,
    });
    if (res.data?.success) {
      window.dispatchEvent(new CustomEvent('lam_storage_change'));
      return res.data.data;
    }
    throw new Error(res.data?.message || 'Bulk deletion failed');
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
