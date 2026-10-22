import { mockStorage } from '../mockStorage';
import { ROLES } from '../../utils/constants';

// Simulated network delay for realistic SaaS UX
const delay = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

export const authApi = {
  /**
   * Student Login with Mobile & OTP
   */
  async loginStudent(mobile, _otp) {
    await delay();
    const users = mockStorage.getUsers();
    // Match by mobile or return default student if testing
    const student = users.find(
      (u) => u.role === ROLES.STUDENT && (u.mobile === mobile || mobile === '9876543210' || !mobile)
    ) || users.find(u => u.role === ROLES.STUDENT);

    if (!student) {
      throw new Error('Student with this mobile number not found in hostel records');
    }

    mockStorage.setCurrentUser(student);
    localStorage.setItem('lam_auth_token', `mock-token-${student.id}-${Date.now()}`);
    mockStorage.addAuditLog({
      user: student.name,
      role: 'Student',
      action: 'Student Logged In',
      details: `Logged in via mobile OTP verification (${student.studentId})`,
    });

    return { success: true, user: student, token: 'mock-jwt-token' };
  },

  /**
   * Staff / Admin Login with Email / Username & Password
   */
  async loginStaff(emailOrUsername, password, targetRole) {
    await delay();
    const users = mockStorage.getUsers();
    const user = users.find(
      (u) =>
        u.role === targetRole &&
        (u.email?.toLowerCase() === emailOrUsername?.toLowerCase() ||
          u.name?.toLowerCase().includes(emailOrUsername?.toLowerCase() || '') ||
          !emailOrUsername)
    ) || users.find((u) => u.role === targetRole);

    if (!user) {
      throw new Error(`Invalid credentials or role mismatch for ${targetRole}`);
    }

    mockStorage.setCurrentUser(user);
    localStorage.setItem('lam_auth_token', `mock-token-${user.id}-${Date.now()}`);
    mockStorage.addAuditLog({
      user: user.name,
      role: user.role,
      action: 'Staff Logged In',
      details: `Logged in via credentials (${user.email || user.name})`,
    });

    return { success: true, user, token: 'mock-jwt-token' };
  },

  /**
   * Switch to a demo persona directly
   */
  async quickSwitch(role) {
    await delay(100);
    const users = mockStorage.getUsers();
    const user = users.find((u) => u.role === role);
    if (!user) throw new Error(`Role ${role} persona not found`);

    mockStorage.setCurrentUser(user);
    localStorage.setItem('lam_auth_token', `mock-token-${user.id}`);
    mockStorage.addAuditLog({
      user: user.name,
      role: user.role,
      action: 'Quick Role Switch',
      details: `Switched active session to ${user.name} (${user.role})`,
    });
    return user;
  },

  /**
   * Get Current Session User
   */
  async getCurrentUser() {
    await delay(50);
    return mockStorage.getCurrentUser();
  },

  /**
   * Logout current session
   */
  async logout() {
    await delay(100);
    const currentUser = mockStorage.getCurrentUser();
    if (currentUser) {
      mockStorage.addAuditLog({
        user: currentUser.name,
        role: currentUser.role,
        action: 'User Logged Out',
        details: 'User logged out of the session',
      });
    }
    mockStorage.setCurrentUser(null);
    localStorage.removeItem('lam_auth_token');
    return { success: true };
  },
};
