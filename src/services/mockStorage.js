import {
  INITIAL_USERS,
  INITIAL_APPLICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_PERMISSIONS,
  INITIAL_PARENT_NOTIFICATIONS,
} from '../mock/seedData';
import { HOSTELS, ROLES } from '../utils/constants';

const STORAGE_KEYS = {
  USERS: 'lam_users',
  APPLICATIONS: 'lam_applications',
  AUDIT_LOGS: 'lam_audit_logs',
  HOSTELS: 'lam_hostels',
  PERMISSIONS: 'lam_permissions',
  CURRENT_USER: 'lam_current_user',
  PARENT_NOTIFICATIONS: 'lam_parent_notifications',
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
    } else {
      // Ensure parent persona is merged if missing from existing localStorage
      try {
        const currentUsers = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS)) || [];
        if (!currentUsers.some((u) => u.role === ROLES.PARENT)) {
          const parentUser = INITIAL_USERS.find((u) => u.role === ROLES.PARENT);
          if (parentUser) {
            currentUsers.push(parentUser);
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(currentUsers));
          }
        }
      } catch {
        // ignore
      }
    }

    if (!localStorage.getItem(STORAGE_KEYS.APPLICATIONS)) {
      localStorage.setItem(STORAGE_KEYS.APPLICATIONS, JSON.stringify(INITIAL_APPLICATIONS));
    } else {
      // Ensure active leave LA-2026-1027 is present for realistic movement/active leaves
      try {
        const currentApps = JSON.parse(localStorage.getItem(STORAGE_KEYS.APPLICATIONS)) || [];
        if (!currentApps.some((a) => a.id === 'LA-2026-1027')) {
          const app1027 = INITIAL_APPLICATIONS.find((a) => a.id === 'LA-2026-1027');
          if (app1027) {
            currentApps.unshift(app1027);
            localStorage.setItem(STORAGE_KEYS.APPLICATIONS, JSON.stringify(currentApps));
          }
        }
      } catch {
        // ignore
      }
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
    if (!localStorage.getItem(STORAGE_KEYS.PARENT_NOTIFICATIONS)) {
      localStorage.setItem(
        STORAGE_KEYS.PARENT_NOTIFICATIONS,
        JSON.stringify(INITIAL_PARENT_NOTIFICATIONS)
      );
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
    localStorage.setItem(
      STORAGE_KEYS.PARENT_NOTIFICATIONS,
      JSON.stringify(INITIAL_PARENT_NOTIFICATIONS)
    );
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

  // Parent Notifications
  getParentNotifications() {
    try {
      return (
        JSON.parse(localStorage.getItem(STORAGE_KEYS.PARENT_NOTIFICATIONS)) ||
        INITIAL_PARENT_NOTIFICATIONS
      );
    } catch {
      return INITIAL_PARENT_NOTIFICATIONS;
    }
  }

  saveParentNotifications(notifs) {
    localStorage.setItem(STORAGE_KEYS.PARENT_NOTIFICATIONS, JSON.stringify(notifs));
    notifyUpdate();
  }

  addParentNotification(notif) {
    const list = this.getParentNotifications();
    const newNotif = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      read: false,
      ...notif,
    };
    list.unshift(newNotif);
    localStorage.setItem(STORAGE_KEYS.PARENT_NOTIFICATIONS, JSON.stringify(list.slice(0, 50)));
    notifyUpdate();
    return newNotif;
  }
}

export const mockStorage = new MockStorageManager();
