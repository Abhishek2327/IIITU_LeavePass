import { mockStorage } from '../mockStorage';
import { ROLES, LEAVE_STATUSES } from '../../utils/constants';

const delay = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

export const parentApi = {
  /**
   * Helper: Get current parent persona user
   */
  async getParentUser(parentId) {
    const users = mockStorage.getUsers();
    let parent = null;

    if (parentId) {
      parent = users.find((u) => u.id === parentId && u.role === ROLES.PARENT);
    }

    if (!parent) {
      const currentUser = mockStorage.getCurrentUser();
      if (currentUser?.role === ROLES.PARENT) {
        parent = currentUser;
      }
    }

    if (!parent) {
      parent = users.find((u) => u.role === ROLES.PARENT);
    }

    if (!parent) {
      throw new Error('Parent persona not found. Please switch to Parent role in demo switcher.');
    }

    return parent;
  },

  /**
   * Helper: Get linked students for a parent
   */
  async getLinkedStudents(parentId) {
    const parent = await this.getParentUser(parentId);
    const users = mockStorage.getUsers();
    const studentIds = parent.linkedStudentIds || [];
    return users.filter((u) => studentIds.includes(u.studentId));
  },

  /**
   * Dashboard Summary for Parent
   */
  async getDashboardSummary(parentId) {
    await delay(120);
    const parent = await this.getParentUser(parentId);
    const linkedStudents = await this.getLinkedStudents(parent.id);
    const linkedStudentIds = parent.linkedStudentIds || [];
    const allApps = mockStorage.getApplications();

    // Applications strictly for linked students
    const studentApps = allApps.filter((a) => linkedStudentIds.includes(a.studentId));

    const total = studentApps.length;
    const pendingParent = studentApps.filter(
      (a) => a.status === LEAVE_STATUSES.PENDING_PARENT
    ).length;
    const currentlyOutside = studentApps.filter(
      (a) =>
        a.status === LEAVE_STATUSES.EXIT_RECORDED ||
        (Boolean(a.exitRecordedAt) && !a.returnRecordedAt)
    ).length;
    const completed = studentApps.filter(
      (a) => a.status === LEAVE_STATUSES.COMPLETED || a.status === LEAVE_STATUSES.RETURNED
    ).length;

    const pendingRequests = studentApps.filter(
      (a) => a.status === LEAVE_STATUSES.PENDING_PARENT
    );

    // Filter movements that have actual exit or pass
    const recentMovements = studentApps
      .filter((a) => a.exitRecordedAt || a.status === LEAVE_STATUSES.APPROVED)
      .slice(0, 5);

    return {
      parent,
      primaryStudent: linkedStudents[0] || null,
      students: linkedStudents,
      stats: {
        total,
        pendingParent,
        currentlyOutside,
        completed,
      },
      pendingRequests,
      recentMovements,
    };
  },

  /**
   * Get all verification requests for linked students
   */
  async getVerificationRequests(parentId, filters = {}) {
    await delay(150);
    const parent = await this.getParentUser(parentId);
    const linkedStudentIds = parent.linkedStudentIds || [];
    let apps = mockStorage.getApplications().filter((a) => linkedStudentIds.includes(a.studentId));

    if (filters.status && filters.status !== 'All') {
      if (filters.status === 'Pending Action') {
        apps = apps.filter((a) => a.status === LEAVE_STATUSES.PENDING_PARENT);
      } else if (filters.status === 'Verified') {
        apps = apps.filter(
          (a) =>
            a.parentVerifiedAt ||
            [
              LEAVE_STATUSES.PARENT_VERIFIED,
              LEAVE_STATUSES.PENDING_HEAD_WARDEN,
              LEAVE_STATUSES.APPROVED,
              LEAVE_STATUSES.EXIT_RECORDED,
              LEAVE_STATUSES.COMPLETED,
            ].includes(a.status)
        );
      } else {
        apps = apps.filter((a) => a.status === filters.status);
      }
    }

    if (filters.leaveType && filters.leaveType !== 'All') {
      apps = apps.filter((a) => a.leaveType === filters.leaveType);
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      apps = apps.filter(
        (a) =>
          a.id.toLowerCase().includes(q) ||
          a.studentName?.toLowerCase().includes(q) ||
          a.studentId?.toLowerCase().includes(q) ||
          a.destination?.toLowerCase().includes(q) ||
          a.reason?.toLowerCase().includes(q)
      );
    }

    return apps.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  },

  /**
   * Get a single verification request with ownership validation
   */
  async getRequestById(parentId, applicationId) {
    await delay(100);
    const parent = await this.getParentUser(parentId);
    const apps = mockStorage.getApplications();
    const app = apps.find((a) => a.id === applicationId);

    if (!app) {
      throw new Error(`Leave application ${applicationId} not found.`);
    }

    // Role access & student privacy check
    const linkedStudentIds = parent.linkedStudentIds || [];
    if (!linkedStudentIds.includes(app.studentId)) {
      throw new Error(
        `Access Denied: You do not have guardian authorization to view leave records for student ID ${app.studentId}.`
      );
    }

    return app;
  },

  /**
   * Validate OTP for Demo Parent Verification
   */
  async verifyOtp(parentId, { applicationId, otp }) {
    await delay(200);
    await this.getRequestById(parentId, applicationId); // ownership check

    const validDemoOtp = '123456';
    if (!otp || otp.trim() !== validDemoOtp) {
      throw new Error('Invalid verification code. Please enter the demo OTP (123456).');
    }

    return {
      success: true,
      message: 'OTP verification successful. You may now approve or reject this leave request.',
    };
  },

  /**
   * Submit Parent Verification Decision (Approve / Reject)
   */
  async respondToRequest(parentId, { applicationId, decision, remarks = '', otpVerified = false }) {
    await delay(250);
    const parent = await this.getParentUser(parentId);
    const apps = mockStorage.getApplications();
    const idx = apps.findIndex((a) => a.id === applicationId);

    if (idx === -1) {
      throw new Error(`Application ${applicationId} not found.`);
    }

    const app = apps[idx];
    const linkedStudentIds = parent.linkedStudentIds || [];
    if (!linkedStudentIds.includes(app.studentId)) {
      throw new Error('Access Denied: You cannot respond to a request for this student.');
    }

    // Prevent changing previously submitted decision
    if (app.parentVerifiedAt || app.status === LEAVE_STATUSES.REJECTED) {
      throw new Error('A decision has already been submitted for this leave application.');
    }

    const now = new Date().toISOString();

    if (decision === 'approve') {
      if (!otpVerified) {
        throw new Error('OTP verification is required before approving a leave request.');
      }

      // Move to Warden approval stage
      app.status = LEAVE_STATUSES.PARENT_VERIFIED;
      app.parentVerifiedAt = now;
      app.parentVerificationMethod = 'Parent Portal OTP';
      app.parentVerifiedBy = `${parent.name} (${parent.relationship || 'Guardian'})`;
      app.parentVerificationNotes = remarks || 'Approved by guardian via OTP.';

      app.history.push({
        stage: 'Parent Verification',
        timestamp: now,
        note: `Approved via Parent Portal OTP by ${parent.name} (${parent.relationship || 'Guardian'}). Forwarded to Hostel Warden.`,
      });

      // Add parent notification
      mockStorage.addParentNotification({
        parentId: parent.id,
        studentId: app.studentId,
        applicationId: app.id,
        type: 'parent_approved',
        title: 'Leave Request Approved',
        message: `You approved ${app.studentName}'s leave application (${app.id}) for ${app.destination}. Ready for Warden recommendation.`,
        priority: 'success',
        link: `/parent/verification-requests/${app.id}`,
      });

      mockStorage.addAuditLog({
        user: parent.name,
        role: 'Parent',
        action: 'Parent Approved via OTP',
        applicationId: app.id,
        details: `Guardian ${parent.name} verified and approved leave to ${app.destination}`,
      });
    } else if (decision === 'reject') {
      if (!remarks || !remarks.trim()) {
        throw new Error('A non-empty rejection reason is required to reject the leave request.');
      }

      app.status = LEAVE_STATUSES.REJECTED;
      app.rejectedAt = now;
      app.rejectedBy = `${parent.name} (${parent.relationship || 'Guardian'})`;
      app.rejectionReason = remarks.trim();

      app.history.push({
        stage: 'Rejected',
        timestamp: now,
        note: `Rejected by Parent/Guardian (${parent.name}): ${remarks.trim()}`,
      });

      // Add parent notification
      mockStorage.addParentNotification({
        parentId: parent.id,
        studentId: app.studentId,
        applicationId: app.id,
        type: 'parent_rejected',
        title: 'Leave Request Rejected',
        message: `You rejected ${app.studentName}'s leave request (${app.id}). Reason: ${remarks.trim()}`,
        priority: 'warning',
        link: `/parent/verification-requests/${app.id}`,
      });

      mockStorage.addAuditLog({
        user: parent.name,
        role: 'Parent',
        action: 'Parent Rejected Application',
        applicationId: app.id,
        details: `Rejected by guardian. Reason: ${remarks.trim()}`,
      });
    } else {
      throw new Error('Invalid decision. Must be "approve" or "reject".');
    }

    apps[idx] = app;
    mockStorage.saveApplications(apps);
    return app;
  },

  /**
   * Get Student Movement History
   */
  async getMovementHistory(parentId, filters = {}) {
    await delay(150);
    const parent = await this.getParentUser(parentId);
    const linkedStudentIds = parent.linkedStudentIds || [];
    const allApps = mockStorage.getApplications();

    // Include applications that have progressed past initial submission
    let records = allApps.filter(
      (a) =>
        linkedStudentIds.includes(a.studentId) &&
        [
          LEAVE_STATUSES.APPROVED,
          LEAVE_STATUSES.EXIT_RECORDED,
          LEAVE_STATUSES.RETURNED,
          LEAVE_STATUSES.COMPLETED,
        ].includes(a.status)
    );

    // Map each record with computed movement status
    const now = new Date();
    records = records.map((app) => {
      let movementStatus = 'Approved — Not Yet Exited';

      if (app.status === LEAVE_STATUSES.COMPLETED) {
        movementStatus = 'Completed';
      } else if (app.returnRecordedAt || app.status === LEAVE_STATUSES.RETURNED) {
        movementStatus = 'Returned';
      } else if (app.exitRecordedAt || app.status === LEAVE_STATUSES.EXIT_RECORDED) {
        // Calculate if overdue
        const returnDateTimeStr = `${app.endDate}T${app.expectedReturnTime || '20:00'}:00`;
        const expectedReturn = new Date(returnDateTimeStr);
        if (!isNaN(expectedReturn.getTime()) && now > expectedReturn) {
          movementStatus = 'Overdue';
        } else {
          movementStatus = 'Currently Outside';
        }
      }

      return {
        ...app,
        movementStatus,
      };
    });

    if (filters.status && filters.status !== 'All') {
      records = records.filter((r) => r.movementStatus === filters.status);
    }

    if (filters.leaveType && filters.leaveType !== 'All') {
      records = records.filter((r) => r.leaveType === filters.leaveType);
    }

    if (filters.startDate) {
      records = records.filter((r) => new Date(r.startDate) >= new Date(filters.startDate));
    }

    if (filters.endDate) {
      records = records.filter((r) => new Date(r.endDate) <= new Date(filters.endDate));
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      records = records.filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.destination.toLowerCase().includes(q) ||
          r.leaveType.toLowerCase().includes(q)
      );
    }

    return records.sort(
      (a, b) =>
        new Date(b.exitRecordedAt || b.submittedAt) - new Date(a.exitRecordedAt || a.submittedAt)
    );
  },

  /**
   * Get Active Leaves (approved and exit recorded, but not yet returned)
   */
  async getActiveLeaves(parentId) {
    await delay(120);
    const parent = await this.getParentUser(parentId);
    const linkedStudentIds = parent.linkedStudentIds || [];
    const allApps = mockStorage.getApplications();

    const activeList = allApps.filter(
      (a) =>
        linkedStudentIds.includes(a.studentId) &&
        (a.status === LEAVE_STATUSES.EXIT_RECORDED ||
          (Boolean(a.exitRecordedAt) && !a.returnRecordedAt))
    );

    const now = new Date();

    return activeList.map((app) => {
      const returnDateTimeStr = `${app.endDate}T${app.expectedReturnTime || '20:00'}:00`;
      const expectedReturn = new Date(returnDateTimeStr);
      let isOverdue = false;
      let remainingText = '';

      if (!isNaN(expectedReturn.getTime())) {
        const diffMs = expectedReturn.getTime() - now.getTime();
        if (diffMs < 0) {
          isOverdue = true;
          const overdueMinutes = Math.abs(Math.floor(diffMs / (1000 * 60)));
          const hours = Math.floor(overdueMinutes / 60);
          const mins = overdueMinutes % 60;
          remainingText = `${hours > 0 ? `${hours}h ` : ''}${mins}m overdue`;
        } else {
          const remainingMinutes = Math.floor(diffMs / (1000 * 60));
          const hours = Math.floor(remainingMinutes / 60);
          const mins = remainingMinutes % 60;
          remainingText = `${hours > 0 ? `${hours}h ` : ''}${mins}m remaining`;
        }
      }

      return {
        ...app,
        isOverdue,
        remainingText,
      };
    });
  },

  /**
   * Notifications for Parent
   */
  async getNotifications(parentId) {
    await delay(100);
    const parent = await this.getParentUser(parentId);
    const notifs = mockStorage.getParentNotifications();
    return notifs.filter((n) => n.parentId === parent.id || !n.parentId);
  },

  async markNotificationAsRead(id) {
    const notifs = mockStorage.getParentNotifications();
    const idx = notifs.findIndex((n) => n.id === id);
    if (idx !== -1) {
      notifs[idx].read = true;
      mockStorage.saveParentNotifications(notifs);
    }
    return notifs;
  },

  async markAllNotificationsAsRead(parentId) {
    const parent = await this.getParentUser(parentId);
    let notifs = mockStorage.getParentNotifications();
    notifs = notifs.map((n) => (n.parentId === parent.id ? { ...n, read: true } : n));
    mockStorage.saveParentNotifications(notifs);
    return notifs;
  },
};
