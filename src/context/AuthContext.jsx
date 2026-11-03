import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../services/api/authApi';
import { mockStorage } from '../services/mockStorage';
import { useNotification } from './NotificationContext';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  // If a JWT token exists in storage, start in loading state until verified via /auth/me
  const hasToken = typeof window !== 'undefined' && !!localStorage.getItem('lam_auth_token');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hasToken);
  const { showToast } = useNotification();

  // Synchronize and restore session on page mount / refresh via GET /api/auth/me
  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      const token = localStorage.getItem('lam_auth_token');
      if (!token) {
        if (isMounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      try {
        const currentUser = await authApi.getMe();
        if (isMounted) {
          setUser(currentUser);
        }
      } catch {
        // Invalid or expired token: purge and clear
        localStorage.removeItem('lam_auth_token');
        localStorage.removeItem('lam_current_user');
        mockStorage.setCurrentUser(null);
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    restoreSession();

    // Listen for global auth expired events emitted by axiosClient response interceptor
    const handleAuthExpired = () => {
      setUser(null);
      setLoading(false);
      showToast({
        type: 'error',
        title: 'Session Expired',
        message: 'Your authentication session has expired. Please sign in again.',
      });
    };

    const handleStorageUpdate = () => {
      const current = mockStorage.getCurrentUser();
      setUser(current);
    };

    window.addEventListener('lam_auth_expired', handleAuthExpired);
    window.addEventListener('lam_storage_change', handleStorageUpdate);
    window.addEventListener('storage', handleStorageUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('lam_auth_expired', handleAuthExpired);
      window.removeEventListener('lam_storage_change', handleStorageUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, [showToast]);

  /**
   * Generic Email + Password Authentication (POST /api/auth/login)
   */
  const login = async (email, password) => {
    setLoading(true);
    try {
      const res = await authApi.login(email, password);
      setUser(res.user);
      showToast({
        type: 'success',
        title: 'Welcome Back!',
        message: `Logged in as ${res.user.name} (${res.user.role.toUpperCase()})`,
      });
      return res.user;
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Invalid email or password';
      showToast({
        type: 'error',
        title: 'Authentication Failed',
        message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Student Login
   */
  const loginStudent = async (mobile, otp) => {
    setLoading(true);
    try {
      const res = await authApi.loginStudent(mobile, otp);
      setUser(res.user);
      showToast({
        type: 'success',
        title: 'Welcome Back!',
        message: `Logged in as ${res.user.name} (${res.user.studentId || res.user.role})`,
      });
      return res.user;
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Unable to log in student';
      showToast({
        type: 'error',
        title: 'Authentication Failed',
        message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Staff / Institutional Login
   */
  const loginStaff = async (emailOrUsername, password, role) => {
    setLoading(true);
    try {
      const res = await authApi.loginStaff(emailOrUsername, password, role);
      setUser(res.user);
      // Strictly use the database-derived role from the backend response, not client-supplied role
      const actualRole = (res.user.role || role || '').toUpperCase();
      showToast({
        type: 'success',
        title: 'Welcome Back!',
        message: `Logged in as ${res.user.name} (${actualRole})`,
      });
      return res.user;
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Invalid institutional credentials';
      showToast({
        type: 'error',
        title: 'Login Error',
        message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * 1-Click Role Switcher
   */
  const quickSwitchRole = async (role) => {
    setLoading(true);
    try {
      const switchedUser = await authApi.quickSwitch(role);
      setUser(switchedUser);
      showToast({
        type: 'info',
        title: 'Persona Switched',
        message: `Now acting as ${switchedUser.name} (${switchedUser.role})`,
      });
      return switchedUser;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Switch Failed',
        message: err.message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Logout (POST /api/auth/logout + client cleanup)
   */
  const logout = async () => {
    setLoading(true);
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setLoading(false);
      showToast({
        type: 'info',
        title: 'Logged Out',
        message: 'You have been signed out successfully',
      });
    }
  };

  const resetAllData = () => {
    mockStorage.resetToDefaults();
    setUser(mockStorage.getCurrentUser());
    showToast({
      type: 'info',
      title: 'Demo Reset',
      message: 'All leave applications and audit records have been reset to factory seed data.',
    });
  };

  const value = {
    user,
    role: user?.role || null,
    isAuthenticated: !!user,
    loading,
    login,
    loginStudent,
    loginStaff,
    quickSwitchRole,
    logout,
    resetAllData,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
