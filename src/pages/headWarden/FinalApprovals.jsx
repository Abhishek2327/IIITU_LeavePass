import React, { useState } from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LeaveTimeline } from '../../components/leave/LeaveTimeline';
import { RejectRemarksModal } from '../../components/modals/RejectRemarksModal';
import { BaseModal } from '../../components/modals/BaseModal';
import { LeavePass } from '../../components/leave/LeavePass';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import {
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Phone,
  UserCheck,
  Calendar,
  MapPin,
  Clock,
  Sparkles,
  QrCode,
} from 'lucide-react';

export const FinalApprovals = () => {
  const { applications, finalApproveByHeadWarden, rejectApplication } = useLeaves();
  const { user } = useAuth();

  const [selectedApp, setSelectedApp] = useState(null);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [justApprovedPass, setJustApprovedPass] = useState(null);

  // Applications waiting for Head Warden
  const pendingApprovals = applications.filter(
    (a) => a.status === LEAVE_STATUSES.PENDING_HEAD_WARDEN
  );

  const handleFinalApprove = async (app) => {
    const updated = await finalApproveByHeadWarden(app.id, {
      remarks: 'Sanctioned by Chief Warden. Ensure hostel check-in prior to curfew.',
      approvedBy: user?.name || 'Dr. Sunita Verma',
    });
    setJustApprovedPass(updated);
  };

  const handleOpenReject = (app) => {
    setSelectedApp(app);
    setIsRejectModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Final Approval Desk"
        subtitle="Review verified requests and issue official verifiable digital Leave Passes"
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
            {pendingApprovals.length} Awaiting Sign-off
          </span>
        }
      />

      {pendingApprovals.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-slate-200/80 text-center shadow-card max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-100">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 font-display">No Pending Approvals</h3>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            All leave applications forwarded by hostel wardens have been processed.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {pendingApprovals.map((app) => (
            <div
              key={app.id}
              className="bg-white rounded-3xl border border-slate-200/80 shadow-card overflow-hidden"
            >
              {/* Card Header Strip */}
              <div className="p-6 pb-4 bg-slate-50/70 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {app.id}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900">{app.studentName}</h3>
                    <span className="text-xs text-slate-500">
                      ({app.studentId} • {app.hostel}, Room {app.room})
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Submitted: {formatDateTime(app.submittedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    variant="danger"
                    size="sm"
                    icon={XCircle}
                    onClick={() => handleOpenReject(app)}
                  >
                    Reject
                  </Button>
                  <Button
                    variant="primary"
                    icon={CheckCircle2}
                    onClick={() => handleFinalApprove(app)}
                    className="shadow-md shadow-blue-500/20 bg-emerald-600 hover:bg-emerald-700"
                  >
                    Final Approve & Issue Pass
                  </Button>
                </div>
              </div>

              {/* Body: 2 Columns - Verification details on left, timeline on right */}
              <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  {/* Leave Details Box */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400 block font-semibold uppercase">Category</span>
                      <span className="font-bold text-slate-800 text-sm">{app.leaveType}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-semibold uppercase">Destination</span>
                      <span className="font-bold text-slate-800 text-sm flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {app.destination}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-semibold uppercase">Departure</span>
                      <span className="font-medium text-slate-800">
                        {formatDate(app.startDate)} ({app.startTime || '08:00 AM'})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-semibold uppercase">Expected Return</span>
                      <span className="font-medium text-slate-800">
                        {formatDate(app.endDate)} ({app.expectedReturnTime || '08:00 PM'})
                      </span>
                    </div>
                  </div>

                  {/* Stated Purpose */}
                  <div>
                    <span className="text-xs font-semibold text-slate-400 uppercase block mb-1">
                      Reason for Travel
                    </span>
                    <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                      {app.reason}
                    </p>
                  </div>

                  {/* Verification Stamping Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Parent Verification Stamp */}
                    <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900 mb-1">
                        <ShieldCheck className="w-4 h-4 text-blue-600" />
                        Guardian Verified
                      </div>
                      <p className="text-xs text-slate-700 font-semibold">{app.parentName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">+91 {app.parentPhone}</p>
                      <span className="text-[10px] text-blue-600 mt-1 block">
                        Verified via {app.parentVerificationMethod || 'Call/OTP'}
                      </span>
                    </div>

                    {/* Warden Recommendation Stamp */}
                    <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 mb-1">
                        <UserCheck className="w-4 h-4 text-emerald-600" />
                        Warden Endorsement
                      </div>
                      <p className="text-xs text-slate-700 font-semibold">
                        {app.wardenApprovedBy || 'Resident Warden'}
                      </p>
                      <p className="text-[11px] text-emerald-800 italic mt-0.5">
                        "{app.wardenRemarks || 'Recommended for travel approval'}"
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right: Embedded Timeline */}
                <div>
                  <LeaveTimeline application={app} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rejection Modal */}
      {selectedApp && (
        <RejectRemarksModal
          isOpen={isRejectModalOpen}
          onClose={() => setIsRejectModalOpen(false)}
          application={selectedApp}
          role="Head Warden"
          onConfirm={(reason) =>
            rejectApplication(selectedApp.id, {
              reason,
              rejectedBy: user?.name || 'Dr. Sunita Verma',
              role: 'Head Warden',
            })
          }
        />
      )}

      {/* Success Modal showing Newly Generated Leave Pass */}
      {justApprovedPass && (
        <BaseModal
          isOpen={!!justApprovedPass}
          onClose={() => setJustApprovedPass(null)}
          title="Leave Pass Generated Successfully!"
          subtitle={`Leave Token #${justApprovedPass.leaveToken} is now active`}
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            <LeavePass application={justApprovedPass} />
            <div className="pt-2 flex justify-end">
              <Button variant="primary" onClick={() => setJustApprovedPass(null)}>
                Done
              </Button>
            </div>
          </div>
        </BaseModal>
      )}
    </div>
  );
};
