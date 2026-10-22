import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { leaveApi } from '../services/api/leaveApi';
import { securityApi } from '../services/api/securityApi';
import { useNotification } from './NotificationContext';
import confetti from 'canvas-confetti';

const LeaveContext = createContext(null);

export const LeaveProvider = ({ children }) => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const { showToast } = useNotification();

  const fetchApplications = useCallback((filters = {}) => {
    let ignore = false;
    leaveApi.getApplications(filters)
      .then((data) => {
        if (!ignore) setApplications(data);
      })
      .catch((err) => {
        if (!ignore) console.error('Error fetching applications:', err);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // Subscribe to storage update events
  useEffect(() => {
    const cleanup = fetchApplications();
    const handleUpdate = () => {
      fetchApplications();
    };

    window.addEventListener('lam_storage_change', handleUpdate);
    return () => {
      cleanup?.();
      window.removeEventListener('lam_storage_change', handleUpdate);
    };
  }, [fetchApplications]);

  const createApplication = async (formData) => {
    setLoading(true);
    try {
      const created = await leaveApi.createLeaveApplication(formData);
      showToast({
        type: 'success',
        title: formData.isDraft ? 'Draft Saved' : 'Application Submitted!',
        message: formData.isDraft
          ? 'Your draft leave request was saved.'
          : `Application ${created.id} submitted for parent verification.`,
      });
      await fetchApplications();
      return created;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Submission Failed',
        message: err.message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const verifyParent = async (id, details) => {
    setLoading(true);
    try {
      const updated = await leaveApi.verifyParent(id, details);
      showToast({
        type: 'success',
        title: 'Parent Verified',
        message: `Guardian consent confirmed for ${updated.studentName}. Ready for Warden recommendation.`,
      });
      await fetchApplications();
      return updated;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Verification Failed',
        message: err.message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const approveByWarden = async (id, details) => {
    setLoading(true);
    try {
      const updated = await leaveApi.approveByWarden(id, details);
      showToast({
        type: 'success',
        title: 'Warden Approved',
        message: `Forwarded application ${updated.id} to Head Warden for final sign-off.`,
      });
      await fetchApplications();
      return updated;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Approval Error',
        message: err.message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const finalApproveByHeadWarden = async (id, details) => {
    setLoading(true);
    try {
      const updated = await leaveApi.finalApproveByHeadWarden(id, details);
      // Trigger subtle celebration confetti for student's approval
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore if not supported
      }

      showToast({
        type: 'success',
        title: 'Leave Pass Generated!',
        message: `Application ${updated.id} approved. Security Token ${updated.leaveToken} is now active.`,
      });
      await fetchApplications();
      return updated;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Approval Error',
        message: err.message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const rejectApplication = async (id, details) => {
    setLoading(true);
    try {
      const updated = await leaveApi.rejectApplication(id, details);
      showToast({
        type: 'warning',
        title: 'Application Rejected',
        message: `Application ${updated.id} was rejected with recorded remarks.`,
      });
      await fetchApplications();
      return updated;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Rejection Failed',
        message: err.message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const recordExit = async (id, details) => {
    setLoading(true);
    try {
      const updated = await securityApi.recordExit(id, details);
      showToast({
        type: 'success',
        title: 'Exit Authorized & Logged',
        message: `${updated.studentName} departed through gate. Exit timestamp logged.`,
      });
      await fetchApplications();
      return updated;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Exit Recording Failed',
        message: err.message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const recordReturn = async (id, details) => {
    setLoading(true);
    try {
      const updated = await securityApi.recordReturn(id, details);
      showToast({
        type: 'success',
        title: 'Return Logged - Leave Completed',
        message: `${updated.studentName} returned to campus. Leave cycle marked as Completed!`,
      });
      await fetchApplications();
      return updated;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Return Recording Failed',
        message: err.message,
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const value = {
    applications,
    loading,
    fetchApplications,
    createApplication,
    verifyParent,
    approveByWarden,
    finalApproveByHeadWarden,
    rejectApplication,
    recordExit,
    recordReturn,
  };

  return <LeaveContext.Provider value={value}>{children}</LeaveContext.Provider>;
};

export const useLeaves = () => {
  const context = useContext(LeaveContext);
  if (!context) {
    throw new Error('useLeaves must be used within LeaveProvider');
  }
  return context;
};
