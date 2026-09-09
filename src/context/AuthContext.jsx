import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../services/api/authApi';
import { mockStorage } from '../services/mockStorage';
import { useNotification } from './NotificationContext';
import { ROLES } from '../utils/constants';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => mockStorage.getCurrentUser());
  const [loading, setLoading] = useState(false);
  const { showToast } = useNotification();

  // Keep state synchronized with localStorage and cross-component updates
  useEffect(() => {
    const handleStorageUpdate = () => {
      const current = mockStorage.getCurrentUser();
      setUser(current);
    };

    window.addEventListener('lam_storage_change', handleStorageUpdate);
    window.addEventListener('storage', handleStorageUpdate);

    return () => {
      window.removeEventListener('lam_storage_change', handleStorageUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, []);

  const loginStudent = async (mobile, otp) => {
    setLoading(true);
    try {
      const res = await authApi.loginStudent(mobile, otp);
      setUser(res.user);
      showToast({
        type: 'success',
        title: 'Welcome Back!',
        message: `Logged in as ${res.user.name} (${res.user.studentId})`,
      });
      return res.user;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Authentication Failed',
        message: err.message || 'Unable to log in student',
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const loginStaff = async (emailOrUsername, password, role) => {
    setLoading(true);
    try {
      const res = await authApi.loginStaff(emailOrUsername, password, role);
      setUser(res.user);
      showToast({
        type: 'success',
        title: 'Welcome Back!',
        message: `Logged in as ${res.user.name} (${role.toUpperCase()})`,
      });
      return res.user;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Login Error',
        message: err.message || 'Invalid staff credentials',
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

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
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    await authApi.logout();
    setUser(null);
    showToast({
      type: 'info',
      title: 'Logged Out',
      message: 'You have been signed out successfully',
    });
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
