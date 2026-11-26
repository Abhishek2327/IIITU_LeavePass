import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { realParentApi as parentApi } from '../../services/api/realParentApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { SearchBar } from '../../components/tables/SearchBar';
import { Select } from '../../components/forms/Select';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { ParentOtpVerificationModal } from '../../components/parent/ParentOtpVerificationModal';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../../utils/constants';
import {
  ShieldCheck,
  Clock,
  Eye,
  CheckCircle2,
  XCircle,
  MapPin,
  User,
  ArrowRight,
} from 'lucide-react';

export const LeaveVerificationRequests = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useNotification();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  // Modal
  const [selectedVerifyApp, setSelectedVerifyApp] = useState(null);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);

  const loadRequests = useCallback(() => {
    let ignore = false;
    parentApi.getAllRequests({
      status: statusFilter,
      leaveType: typeFilter,
      search,
    })
      .then((data) => {
        if (!ignore) setRequests(data);
      })
      .catch((err) => {
        if (!ignore) console.error(err);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [statusFilter, typeFilter, search]);

  useEffect(() => {
    const cleanup = loadRequests();
    window.addEventListener('lam_storage_change', loadRequests);
    return () => {
      cleanup?.();
      window.removeEventListener('lam_storage_change', loadRequests);
    };
  }, [loadRequests]);

  const handleOpenVerify = (e, app) => {
    e.stopPropagation();
    setSelectedVerifyApp(app);
    setIsVerifyModalOpen(true);
  };

  const handleVerificationResponse = async ({ decision, remarks, otp, otpVerified }) => {
    if (!selectedVerifyApp) return;
    try {
      const updated = await parentApi.respondToRequest({
        applicationId: selectedVerifyApp._id || selectedVerifyApp.id,
        decision,
        remarks,
        otp,
        otpVerified,
      });

      const displayId = updated?.applicationId || updated?.id || selectedVerifyApp.id;
      showToast({
        type: decision === 'approve' ? 'success' : 'warning',
        title: decision === 'approve' ? 'Consent Approved' : 'Request Rejected',
        message:
          decision === 'approve'
            ? `Leave request ${displayId} verified via OTP and forwarded to Hostel Warden.`
            : `Leave request ${displayId} marked as Rejected.`,
      });

      await loadRequests();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action Failed',
        message: err.message,
      });
    }
  };

  const pendingCount = requests.filter((r) => r.status === LEAVE_STATUSES.PENDING_PARENT).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Verification Requests"
        subtitle="Review, authenticate with OTP, and track approvals for your child's leave applications"
        badge={
          pendingCount > 0 ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
              {pendingCount} Awaiting Your Consent
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
              Up to date
            </span>
          )
        }
      />

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col md:flex-row items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by ID, destination, reason, or student..."
          className="w-full md:w-80"
        />

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'All', label: 'All Statuses' },
              { value: 'Pending Action', label: 'Pending Parent Verification' },
              { value: 'Verified', label: 'Parent Verified' },
              { value: LEAVE_STATUSES.APPROVED, label: 'Approved & Pass Issued' },
              { value: LEAVE_STATUSES.REJECTED, label: 'Rejected' },
              { value: LEAVE_STATUSES.COMPLETED, label: 'Completed' },
            ]}
            className="w-full sm:w-48"
          />

          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[
              { value: 'All', label: 'All Categories' },
              ...LEAVE_TYPES.map((t) => ({ value: t, label: t })),
            ]}
            className="w-full sm:w-40"
          />
        </div>
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No verification requests found"
          description="There are no leave requests matching your current filters."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setStatusFilter('All');
            setTypeFilter('All');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {requests.map((app) => {
            const isPending = app.status === LEAVE_STATUSES.PENDING_PARENT;
            const isParentVerified =
              app.parentVerifiedAt ||
              [
                LEAVE_STATUSES.PARENT_VERIFIED,
                LEAVE_STATUSES.PENDING_HEAD_WARDEN,
                LEAVE_STATUSES.APPROVED,
                LEAVE_STATUSES.EXIT_RECORDED,
                LEAVE_STATUSES.COMPLETED,
              ].includes(app.status);

            const isWardenApproved =
              app.wardenApprovedAt ||
              [
                LEAVE_STATUSES.PENDING_HEAD_WARDEN,
                LEAVE_STATUSES.APPROVED,
                LEAVE_STATUSES.EXIT_RECORDED,
                LEAVE_STATUSES.COMPLETED,
              ].includes(app.status);

            const isHeadWardenApproved =
              app.headWardenApprovedAt ||
              [
                LEAVE_STATUSES.APPROVED,
                LEAVE_STATUSES.EXIT_RECORDED,
                LEAVE_STATUSES.COMPLETED,
              ].includes(app.status);

            return (
              <div
                key={app.id}
                onClick={() => navigate(`/parent/verification-requests/${app.id}`)}
                className={`bg-white rounded-3xl border transition-all duration-200 p-5 sm:p-6 shadow-card hover:shadow-card-hover cursor-pointer ${
                  isPending
                    ? 'border-amber-300 ring-2 ring-amber-400/20 bg-amber-50/20'
                    : 'border-slate-200/80'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  {/* Left: ID & Student */}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                        {app.id}
                      </span>
                      <span className="text-base font-bold text-slate-900 font-display">
                        {app.leaveType}
                      </span>
                      {isPending && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                          Action Required
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Student: <strong className="text-slate-800">{app.studentName}</strong> ({app.studentId}) • {app.hostel} ({app.room})
                      </span>
                    </p>
                  </div>

                  {/* Right: Status badge & primary action */}
                  <div className="flex items-center gap-3 self-start lg:self-center">
                    <StatusBadge status={app.status} size="md" />

                    {isPending ? (
                      <Button
                        size="sm"
                        variant="primary"
                        icon={ShieldCheck}
                        onClick={(e) => handleOpenVerify(e, app)}
                        className="shadow-sm shadow-blue-500/20 text-xs"
                      >
                        Verify & Respond
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Eye}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/parent/verification-requests/${app.id}`);
                        }}
                      >
                        View Request
                      </Button>
                    )}
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 py-4 text-xs">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 font-medium block text-[11px]">Destination</span>
                    <p className="font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {app.destination}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 font-medium block text-[11px]">Departure Schedule</span>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {formatDate(app.startDate)} • {app.startTime || '08:00 AM'}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 font-medium block text-[11px]">Expected Return</span>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {formatDate(app.endDate)} • {app.expectedReturnTime || '08:00 PM'}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 font-medium block text-[11px]">Submitted On</span>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {formatDateTime(app.submittedAt)}
                    </p>
                  </div>
                </div>

                {/* Stated Reason */}
                <div className="text-xs text-slate-600 bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                  <strong className="text-slate-700">Student Stated Reason:</strong> {app.reason}
                </div>

                {/* Micro Workflow Status Pipeline Badges */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Parent Verification Status */}
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px]">
                      <span className="text-slate-500">Parent:</span>
                      {isParentVerified ? (
                        <span className="font-semibold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                        </span>
                      ) : (
                        <span className="font-semibold text-amber-700 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-600" /> Pending Action
                        </span>
                      )}
                    </div>

                    {/* Warden Approval Status */}
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px]">
                      <span className="text-slate-500">Warden:</span>
                      {isWardenApproved ? (
                        <span className="font-semibold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Recommended
                        </span>
                      ) : app.status === LEAVE_STATUSES.REJECTED ? (
                        <span className="font-semibold text-rose-700 flex items-center gap-1">
                          <XCircle className="w-3 h-3 text-rose-600" /> Rejected
                        </span>
                      ) : (
                        <span className="font-medium text-slate-500">Awaiting Parent</span>
                      )}
                    </div>

                    {/* Head Warden Status */}
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px]">
                      <span className="text-slate-500">Chief Warden:</span>
                      {isHeadWardenApproved ? (
                        <span className="font-semibold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Pass Issued
                        </span>
                      ) : (
                        <span className="font-medium text-slate-500">Pending</span>
                      )}
                    </div>
                  </div>

                  <span className="text-[11px] font-semibold text-blue-600 flex items-center gap-1 hover:underline">
                    <span>View full timeline</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* OTP Verification Modal */}
      {selectedVerifyApp && (
        <ParentOtpVerificationModal
          isOpen={isVerifyModalOpen}
          onClose={() => setIsVerifyModalOpen(false)}
          application={selectedVerifyApp}
          parent={user}
          onVerifyAndRespond={handleVerificationResponse}
        />
      )}
    </div>
  );
};
