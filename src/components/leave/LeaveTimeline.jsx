import React from 'react';
import { Check, Clock, XCircle, AlertCircle, QrCode, Shield, ArrowRight } from 'lucide-react';
import { formatDateTime } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';

export const LeaveTimeline = ({ application }) => {
  if (!application) return null;

  const isRejected = application.status === LEAVE_STATUSES.REJECTED;

  const stages = [
    {
      id: 'submitted',
      label: 'Application Submitted',
      completed: true,
      timestamp: application.submittedAt,
      actor: application.studentName,
      note: 'Applied through Student Portal',
    },
    {
      id: 'parent',
      label: 'Parent Verification',
      completed: !!application.parentVerifiedAt || [
        LEAVE_STATUSES.PARENT_VERIFIED,
        LEAVE_STATUSES.PENDING_HEAD_WARDEN,
        LEAVE_STATUSES.APPROVED,
        LEAVE_STATUSES.EXIT_RECORDED,
        LEAVE_STATUSES.RETURNED,
        LEAVE_STATUSES.COMPLETED,
      ].includes(application.status),
      current: application.status === LEAVE_STATUSES.PENDING_PARENT,
      timestamp: application.parentVerifiedAt,
      actor: application.parentVerifiedBy || application.parentName,
      note: application.parentVerificationMethod
        ? `${application.parentVerificationMethod}`
        : 'Awaiting parent contact confirmation',
    },
    {
      id: 'warden',
      label: 'Warden Approval',
      completed: !!application.wardenApprovedAt || [
        LEAVE_STATUSES.PENDING_HEAD_WARDEN,
        LEAVE_STATUSES.APPROVED,
        LEAVE_STATUSES.EXIT_RECORDED,
        LEAVE_STATUSES.RETURNED,
        LEAVE_STATUSES.COMPLETED,
      ].includes(application.status),
      current: application.status === LEAVE_STATUSES.PARENT_VERIFIED || application.status === LEAVE_STATUSES.PENDING_WARDEN,
      timestamp: application.wardenApprovedAt,
      actor: application.wardenApprovedBy,
      note: application.wardenRemarks || 'Hostel warden review & recommendation',
    },
    {
      id: 'head_warden',
      label: 'Head Warden Approval',
      completed: !!application.headWardenApprovedAt || [
        LEAVE_STATUSES.APPROVED,
        LEAVE_STATUSES.EXIT_RECORDED,
        LEAVE_STATUSES.RETURNED,
        LEAVE_STATUSES.COMPLETED,
      ].includes(application.status),
      current: application.status === LEAVE_STATUSES.PENDING_HEAD_WARDEN,
      timestamp: application.headWardenApprovedAt,
      actor: application.headWardenApprovedBy || 'Chief Warden',
      note: application.headWardenRemarks || 'Final administrative sign-off',
    },
    {
      id: 'pass',
      label: 'Leave Pass Generated',
      completed: !!application.leaveToken,
      current: false,
      timestamp: application.headWardenApprovedAt,
      actor: 'System Generated',
      note: application.leaveToken ? `Token: ${application.leaveToken}` : 'Digital pass generated upon approval',
    },
    {
      id: 'exit',
      label: 'Exit Recorded',
      completed: !!application.exitRecordedAt || [
        LEAVE_STATUSES.EXIT_RECORDED,
        LEAVE_STATUSES.RETURNED,
        LEAVE_STATUSES.COMPLETED,
      ].includes(application.status),
      current: application.status === LEAVE_STATUSES.APPROVED,
      timestamp: application.exitRecordedAt,
      actor: application.exitSecurityGuard || 'Gate Security',
      note: application.exitGate ? `Departed via ${application.exitGate}` : 'Scanned by gate security on departure',
    },
    {
      id: 'return',
      label: 'Return Recorded',
      completed: !!application.returnRecordedAt || application.status === LEAVE_STATUSES.COMPLETED,
      current: application.status === LEAVE_STATUSES.EXIT_RECORDED,
      timestamp: application.returnRecordedAt,
      actor: application.returnSecurityGuard || 'Gate Security',
      note: application.returnGate ? `Checked in at ${application.returnGate}` : 'Scanned by gate security on return',
    },
    {
      id: 'completed',
      label: 'Leave Completed',
      completed: application.status === LEAVE_STATUSES.COMPLETED,
      current: false,
      timestamp: application.returnRecordedAt,
      actor: 'System',
      note: 'Full leave lifecycle successfully finished',
    },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-card">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-900 font-display">Approval & Travel Timeline</h3>
          <p className="text-xs text-slate-500">Live multi-stage verification progress</p>
        </div>
        {isRejected && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-4 h-4 text-rose-600" />
            Rejected
          </span>
        )}
      </div>

      <div className="relative pl-6 space-y-6 before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {stages.map((stage, idx) => {
          let icon = <div className="w-2 h-2 rounded-full bg-slate-300" />;
          let iconBg = 'bg-slate-100 border-slate-300 text-slate-400';
          let textColor = 'text-slate-500';

          if (stage.completed) {
            icon = <Check className="w-3.5 h-3.5 text-white stroke-[3]" />;
            iconBg = 'bg-emerald-600 border-emerald-600 text-white shadow-sm shadow-emerald-500/20';
            textColor = 'text-slate-900';
          } else if (stage.current) {
            if (isRejected) {
              icon = <XCircle className="w-3.5 h-3.5 text-white" />;
              iconBg = 'bg-rose-600 border-rose-600 text-white';
              textColor = 'text-rose-900 font-semibold';
            } else {
              icon = <Clock className="w-3.5 h-3.5 text-blue-600 animate-pulse" />;
              iconBg = 'bg-blue-50 border-blue-500 text-blue-600 ring-4 ring-blue-500/10';
              textColor = 'text-blue-900 font-semibold';
            }
          }

          return (
            <div key={stage.id} className="relative flex items-start gap-4 group">
              {/* Timeline marker */}
              <div
                className={`absolute -left-6 top-0.5 w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all ${iconBg}`}
              >
                {icon}
              </div>

              {/* Stage content */}
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className={`text-sm font-semibold ${textColor}`}>{stage.label}</h4>
                  {stage.timestamp && (
                    <span className="text-xs text-slate-400 font-mono">
                      {formatDateTime(stage.timestamp)}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{stage.note}</p>

                {stage.actor && stage.completed && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Recorded by: <span className="font-medium text-slate-700">{stage.actor}</span>
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {/* If rejected, show prominent rejection block */}
        {isRejected && (
          <div className="relative flex items-start gap-4">
            <div className="absolute -left-6 top-0.5 w-7 h-7 rounded-full border-2 bg-rose-600 border-rose-600 text-white flex items-center justify-center">
              <XCircle className="w-4 h-4" />
            </div>
            <div className="flex-1 p-3.5 rounded-xl bg-rose-50 border border-rose-200">
              <h4 className="text-sm font-bold text-rose-900">Application Rejected</h4>
              <p className="text-xs text-rose-800 mt-1">{application.rejectionReason}</p>
              <p className="text-[11px] text-rose-600 mt-1">
                By: {application.rejectedBy} • {formatDateTime(application.rejectedAt)}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
