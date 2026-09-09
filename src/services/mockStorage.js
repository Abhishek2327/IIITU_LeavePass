import {
  INITIAL_USERS,
  INITIAL_APPLICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_PERMISSIONS,
} from '../mock/seedData';
import { HOSTELS } from '../utils/constants';

const STORAGE_KEYS = {
  USERS: 'lam_users',
  APPLICATIONS: 'lam_applications',
  AUDIT_LOGS: 'lam_audit_logs',
  HOSTELS: 'lam_hostels',
  PERMISSIONS: 'lam_permissions',
  CURRENT_USER: 'lam_current_user',
};

// Dispatch reactive event to notify listeners
function notifyUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lam_storage_change'));
  }
}

class MockStorageManager {
  constructor() {
    this.init();
  }

  init() {
    if (typeof window === 'undefined') return;

    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.APPLICATIONS)) {
      localStorage.setItem(STORAGE_KEYS.APPLICATIONS, JSON.stringify(INITIAL_APPLICATIONS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS)) {
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(INITIAL_AUDIT_LOGS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.HOSTELS)) {
      localStorage.setItem(STORAGE_KEYS.HOSTELS, JSON.stringify(HOSTELS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PERMISSIONS)) {
      localStorage.setItem(STORAGE_KEYS.PERMISSIONS, JSON.stringify(INITIAL_PERMISSIONS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CURRENT_USER)) {
      // Default to student Aarav Sharma for initial view
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(INITIAL_USERS[0]));
    }
  }

  // Reset demo storage to fresh state
  resetToDefaults() {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    localStorage.setItem(STORAGE_KEYS.APPLICATIONS, JSON.stringify(INITIAL_APPLICATIONS));
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(INITIAL_AUDIT_LOGS));
    localStorage.setItem(STORAGE_KEYS.HOSTELS, JSON.stringify(HOSTELS));
    localStorage.setItem(STORAGE_KEYS.PERMISSIONS, JSON.stringify(INITIAL_PERMISSIONS));
    notifyUpdate();
  }

  // Users
  getUsers() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS)) || INITIAL_USERS;
    } catch {
      return INITIAL_USERS;
    }
  }

  saveUsers(users) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    notifyUpdate();
  }

  getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER));
    } catch {
      return null;
    }
  }

  setCurrentUser(user) {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
    notifyUpdate();
  }

  // Applications
  getApplications() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.APPLICATIONS)) || INITIAL_APPLICATIONS;
    } catch {
      return INITIAL_APPLICATIONS;
    }
  }

  saveApplications(apps) {
    localStorage.setItem(STORAGE_KEYS.APPLICATIONS, JSON.stringify(apps));
    notifyUpdate();
  }

  // Hostels
  getHostels() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.HOSTELS)) || HOSTELS;
    } catch {
      return HOSTELS;
    }
  }

  saveHostels(hostels) {
    localStorage.setItem(STORAGE_KEYS.HOSTELS, JSON.stringify(hostels));
    notifyUpdate();
  }

  // Audit Logs
  getAuditLogs() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS)) || INITIAL_AUDIT_LOGS;
    } catch {
      return INITIAL_AUDIT_LOGS;
    }
  }

  addAuditLog(entry) {
    const logs = this.getAuditLogs();
    const newEntry = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    logs.unshift(newEntry);
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs.slice(0, 100))); // Keep last 100
    notifyUpdate();
    return newEntry;
  }

  // Permissions
  getPermissions() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.PERMISSIONS)) || INITIAL_PERMISSIONS;
    } catch {
      return INITIAL_PERMISSIONS;
    }
  }

  savePermissions(perms) {
    localStorage.setItem(STORAGE_KEYS.PERMISSIONS, JSON.stringify(perms));
    notifyUpdate();
  }
}

export const mockStorage = new MockStorageManager();
