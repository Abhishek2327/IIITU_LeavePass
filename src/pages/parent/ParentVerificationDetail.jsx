import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { realParentApi as parentApi } from '../../services/api/realParentApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { LeaveTimeline } from '../../components/leave/LeaveTimeline';
import { LeavePass } from '../../components/leave/LeavePass';
import { ParentOtpVerificationModal } from '../../components/parent/ParentOtpVerificationModal';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import {
  ArrowLeft,
  MapPin,
  Building2,
  ShieldCheck,
  ShieldAlert,
  User,
  QrCode,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react';

export const ParentVerificationDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unauthorizedError, setUnauthorizedError] = useState(null);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('details'); // 'details' | 'pass'

  const loadApplication = useCallback(() => {
    let ignore = false;
    parentApi.getRequestById(id)
      .then((app) => {
        if (!ignore) {
          setUnauthorizedError(null);
          setApplication(app);
          if (app?.leaveToken) {
            setActiveTab('pass');
          }
        }
      })
      .catch((err) => {
        if (!ignore) {
          setUnauthorizedError(err.message || 'Unauthorized record access.');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  useEffect(() => {
    const cleanup = loadApplication();
    window.addEventListener('lam_storage_change', loadApplication);
    return () => {
      cleanup?.();
      window.removeEventListener('lam_storage_change', loadApplication);
    };
  }, [loadApplication]);

  const handleVerificationResponse = async ({ decision, remarks, otp, otpVerified }) => {
    try {
      const updated = await parentApi.respondToRequest({
        applicationId: application?._id || id,
        decision,
        remarks,
        otp,
        otpVerified,
      });

      const displayId = updated?.applicationId || updated?.id || id;
      showToast({
        type: decision === 'approve' ? 'success' : 'warning',
        title: decision === 'approve' ? 'Consent Approved' : 'Request Rejected',
        message:
          decision === 'approve'
            ? `Leave application ${displayId} was verified via OTP and forwarded to Hostel Warden.`
            : `Leave application ${displayId} marked as Rejected.`,
      });

      await loadApplication();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action Failed',
        message: err.message,
      });
      throw err;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Enforced Ownership / Access Control Screen
  if (unauthorizedError) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-md">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 font-display">Student Access Restricted</h3>
        <p className="text-xs text-slate-600 leading-relaxed bg-rose-50 p-4 rounded-2xl border border-rose-200">
          {unauthorizedError}
        </p>
        <p className="text-[11px] text-slate-400">
          Guardians may only inspect records of students explicitly linked to their profile in institutional records.
        </p>
        <Button onClick={() => navigate('/parent/verification-requests')} icon={ArrowLeft}>
          Back to Verification Requests
        </Button>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center max-w-md mx-auto border border-slate-200">
        <h3 className="text-lg font-bold text-slate-800">Application Not Found</h3>
        <p className="text-xs text-slate-500 mt-1 mb-4">No record exists with ID {id}.</p>
        <Button onClick={() => navigate('/parent/verification-requests')} icon={ArrowLeft}>
          Back to Requests
        </Button>
      </div>
    );
  }

  const isPending = application.status === LEAVE_STATUSES.PENDING_PARENT;
  const isRejected = application.status === LEAVE_STATUSES.REJECTED;
  const hasPass = Boolean(application.leaveToken);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Navigation & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          onClick={() => navigate('/parent/verification-requests')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Verification Requests
        </button>

        {hasPass && (
          <div className="flex p-1 bg-slate-100 rounded-xl">
            <button
              onClick={() => setActiveTab('details')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'details' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Application & Timeline
            </button>
            <button
              onClick={() => setActiveTab('pass')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                activeTab === 'pass' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              Digital Leave Pass
            </button>
          </div>
        )}
      </div>

      <PageHeader
        title={`Leave Application #${application.id}`}
        subtitle={`Submitted by ${application.studentName} on ${formatDateTime(application.submittedAt)}`}
        badge={<StatusBadge status={application.status} size="lg" />}
        actions={
          isPending && (
            <Button
              variant="primary"
              icon={ShieldCheck}
              onClick={() => setIsVerifyModalOpen(true)}
              className="shadow-md shadow-blue-500/20"
            >
              Verify & Respond via OTP
            </Button>
          )
        }
      />

      {/* Prominent Pending Banner if still awaiting action */}
      {isPending && (
        <div className="bg-amber-50 border border-amber-300 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-amber-600 text-white shrink-0 mt-0.5">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-950">
                Guardian OTP Verification Required
              </h4>
              <p className="text-xs text-amber-800 mt-0.5">
                Hostel administration requires your authenticated consent before this leave request can be considered.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            icon={ShieldCheck}
            onClick={() => setIsVerifyModalOpen(true)}
            className="shadow-sm shrink-0"
          >
            Authenticate with OTP
          </Button>
        </div>
      )}

      {/* Decision Summary Card (If already decided) */}
      {application.parentVerifiedAt && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 flex items-start gap-3.5 text-xs">
          <div className="p-2 rounded-xl bg-emerald-600 text-white shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-emerald-950">
              Guardian Verification Completed
            </h4>
            <p className="text-emerald-800 mt-0.5">
              Approved by: <strong>{application.parentVerifiedBy}</strong> on{' '}
              {formatDateTime(application.parentVerifiedAt)} via{' '}
              <strong>{application.parentVerificationMethod || 'OTP'}</strong>.
            </p>
            {application.parentVerificationNotes && (
              <p className="text-emerald-700 italic mt-1 bg-white/70 p-2.5 rounded-xl border border-emerald-100">
                "{application.parentVerificationNotes}"
              </p>
            )}
            <p className="text-[11px] text-emerald-600 mt-2">
              Note: Submitted guardian decisions cannot be altered once recorded.
            </p>
          </div>
        </div>
      )}

      {/* Rejection Summary Card */}
      {isRejected && (
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-5 flex items-start gap-3.5 text-xs">
          <div className="p-2 rounded-xl bg-rose-600 text-white shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-rose-950">Application Rejected</h4>
            <p className="text-rose-800 mt-0.5">
              Decision recorded by: <strong>{application.rejectedBy}</strong> on{' '}
              {formatDateTime(application.rejectedAt)}.
            </p>
            <p className="text-rose-900 font-medium mt-1 bg-white/70 p-2.5 rounded-xl border border-rose-200">
              Reason: {application.rejectionReason}
            </p>
          </div>
        </div>
      )}

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Application & Student details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Main Info Card */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
            <h3 className="text-base font-bold text-slate-900 font-display mb-4 pb-3 border-b border-slate-100">
              Travel & Leave Specifics
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-3.5 bg-slate-50 rounded-2xl">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Category
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block">
                  {application.leaveType}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Destination
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  {application.destination}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Departure Schedule
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block">
                  {formatDate(application.startDate)} • {application.startTime || '08:00 AM'}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Expected Return
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block">
                  {formatDate(application.endDate)} • {application.expectedReturnTime || '08:00 PM'}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Student Stated Reason
              </span>
              <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-2xl leading-relaxed">
                {application.reason}
              </p>
            </div>
          </div>

          {/* Student & Guardian Profile Snapshot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
              <div className="flex items-center gap-2 mb-3">
                <User className="w-4 h-4 text-blue-600" />
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Linked Student
                </h4>
              </div>
              <p className="text-base font-bold text-slate-900">{application.studentName}</p>
              <p className="text-xs font-mono text-blue-600 font-semibold">{application.studentId}</p>
              <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                {application.hostel} • Room {application.room}
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Registered Guardian
                </h4>
              </div>
              <p className="text-base font-bold text-slate-900">{application.parentName}</p>
              <p className="text-xs text-slate-600 font-mono mt-1">
                Phone: +91 {application.parentPhone}
              </p>
              <div className="mt-2 text-xs">
                {application.parentVerifiedAt ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Verified on {formatDate(application.parentVerifiedAt)}
                  </span>
                ) : (
                  <span className="text-amber-700 font-medium">Pending Guardian Verification</span>
                )}
              </div>
            </div>
          </div>

          {/* Workflow Timeline Section */}
          <LeaveTimeline application={application} />
        </div>

        {/* Right 1 Column: Either Leave Pass or Security Note */}
        <div className="space-y-6">
          {hasPass && activeTab === 'pass' ? (
            <LeavePass application={application} />
          ) : (
            <div className="space-y-6">
              {hasPass && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 text-center">
                  <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                  <h4 className="text-sm font-bold text-emerald-900">Digital Leave Pass Active</h4>
                  <p className="text-xs text-emerald-700 mt-1 mb-3">
                    Token: <strong className="font-mono">{application.leaveToken}</strong>
                  </p>
                  <Button
                    size="sm"
                    variant="success"
                    icon={QrCode}
                    onClick={() => setActiveTab('pass')}
                    className="w-full"
                  >
                    View QR Pass
                  </Button>
                </div>
              )}

              {/* Workflow Milestones Guide */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Standard Leave Lifecycle
                </h4>
                <div className="space-y-2.5 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-700 shrink-0">
                      1
                    </span>
                    <span>Student submits leave with dates and stated reason</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-700 shrink-0">
                      2
                    </span>
                    <span>Parent verifies via OTP and provides parental consent</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-700 shrink-0">
                      3
                    </span>
                    <span>Resident Hostel Warden reviews attendance & academic dues</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-700 shrink-0">
                      4
                    </span>
                    <span>Chief Warden signs off and system generates QR pass</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-700 shrink-0">
                      5
                    </span>
                    <span>Security guard logs actual exit and return at Saloh Gate #1</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* OTP Verification Modal */}
      {application && (
        <ParentOtpVerificationModal
          isOpen={isVerifyModalOpen}
          onClose={() => setIsVerifyModalOpen(false)}
          application={{ ...application, id: application._id || application.id }}
          parent={user}
          onVerifyAndRespond={handleVerificationResponse}
        />
      )}
    </div>
  );
};
