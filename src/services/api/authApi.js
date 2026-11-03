import axiosClient from './axiosClient';
import { mockStorage } from '../mockStorage';
import { ROLES } from '../../utils/constants';

// Seeded development credentials matching server/src/scripts/seedUsers.js (Development only)
const DEV_PERSONA_CREDENTIALS = {
  [ROLES.STUDENT]: { email: 'aarav.sharma@college.edu', password: 'DevPass@2026!' },
  [ROLES.PARENT]: { email: 'suresh.sharma@parent.college.edu', password: 'DevPass@2026!' },
  [ROLES.WARDEN]: { email: 'warden.abh@college.edu', password: 'DevPass@2026!' },
  [ROLES.HEAD_WARDEN]: { email: 'chiefwarden@college.edu', password: 'DevPass@2026!' },
  [ROLES.SECURITY]: { email: 'guard.gate1@college.edu', password: 'DevPass@2026!' },
  [ROLES.ADMIN]: { email: 'admin@college.edu', password: 'DevPass@2026!' },
};

export const authApi = {
  /**
   * Primary Authenticated Login (POST /api/auth/login)
   * Authenticates against the Express + MongoDB backend using email & password.
   * Zero mock fallback: backend connection failure throws clear error.
   */
  async login(email, password) {
    try {
      const res = await axiosClient.post('/auth/login', {
        email: email ? email.trim() : '',
        password,
      });

      if (res.data?.success && res.data?.data) {
        const { token, user } = res.data.data;
        localStorage.setItem('lam_auth_token', token);

        // Keep local mock storage synchronized so downstream mock services continue operating
        mockStorage.setCurrentUser(user);
        mockStorage.addAuditLog({
          user: user.name,
          role: user.role,
          action: 'User Logged In',
          details: `Authenticated via backend API (${user.email})`,
        });

        return { success: true, user, token };
      }

      throw new Error(res.data?.message || 'Authentication failed');
    } catch (err) {
      let serverMessage = 'Login failed';
      if (!err.response) {
        serverMessage = 'Backend authentication service is unreachable. Please verify that the API server is running on port 5001.';
      } else if (err.response.data?.message) {
        serverMessage = err.response.data.message;
      } else if (err.message) {
        serverMessage = err.message;
      }
      const error = new Error(serverMessage);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },

  /**
   * Session Restoration (GET /api/auth/me)
   * Retrieves current authenticated user from MongoDB using Bearer token.
   */
  async getMe() {
    try {
      const res = await axiosClient.get('/auth/me');
      if (res.data?.success && res.data?.data?.user) {
        const user = res.data.data.user;
        mockStorage.setCurrentUser(user);
        return user;
      }
      throw new Error(res.data?.message || 'Failed to fetch current user session');
    } catch (err) {
      let message = 'Session verification failed';
      if (!err.response) {
        message = 'Backend authentication service is unreachable. Please verify that the API server is running on port 5001.';
      } else if (err.response.data?.message) {
        message = err.response.data.message;
      }
      const error = new Error(message);
      error.status = err.response?.status;
      error.response = err.response;
      throw error;
    }
  },

  /**
   * Session Termination (POST /api/auth/logout)
   * Clears server-side and client-side session state.
   */
  async logout() {
    try {
      await axiosClient.post('/auth/logout');
    } catch {
      // Non-blocking: always purge local session even if server is unreachable
    } finally {
      const currentUser = mockStorage.getCurrentUser();
      if (currentUser) {
        mockStorage.addAuditLog({
          user: currentUser.name,
          role: currentUser.role,
          action: 'User Logged Out',
          details: 'Session ended by user',
        });
      }
      localStorage.removeItem('lam_auth_token');
      mockStorage.setCurrentUser(null);
    }
    return { success: true };
  },

  /**
   * Staff / Institutional Login
   * Strictly authenticates through backend API - zero mock fallback.
   */
  async loginStaff(emailOrUsername, password, _targetRole) {
    return await this.login(emailOrUsername, password);
  },

  /**
   * Student Login
   * In development, resolves demo student credentials and authenticates via backend API.
   * Disabled in production. Zero mock fallback.
   */
  async loginStudent(mobile, _otp) {
    if (import.meta.env.PROD) {
      throw new Error('Mobile demo login is disabled in production. Please use institutional email credentials.');
    }

    // Resolve student email by mobile mapping
    let studentEmail = 'aarav.sharma@college.edu';
    if (mobile === '9876543222' || mobile?.endsWith('1092')) {
      studentEmail = 'ananya.v@college.edu';
    }

    // Strictly authenticate through backend API - zero mock fallback
    return await this.login(studentEmail, 'DevPass@2026!');
  },

  /**
   * Instant 1-Click Persona Access (Development only)
   * Strictly authenticates through backend API - zero mock fallback.
   */
  async quickSwitch(role) {
    if (import.meta.env.PROD) {
      throw new Error('Quick demo persona switcher is disabled in production.');
    }

    const creds = DEV_PERSONA_CREDENTIALS[role];
    if (!creds) {
      throw new Error(`Role persona '${role}' credentials not configured.`);
    }

    // Strictly authenticate through backend API - zero mock fallback
    const res = await this.login(creds.email, creds.password);
    return res.user;
  },

  /**
   * Synchronous cached user inspection
   */
  getCurrentUser() {
    return mockStorage.getCurrentUser();
  },
};
