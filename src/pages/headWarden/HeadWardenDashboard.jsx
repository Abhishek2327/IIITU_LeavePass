import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DashboardCard } from '../../components/common/DashboardCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { formatDate } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import {
  CheckSquare,
  CheckCircle,
  XCircle,
  Clock,
  ArrowRight,
  ShieldCheck,
  Building2,
  Users,
} from 'lucide-react';

export const HeadWardenDashboard = () => {
  const { user } = useAuth();
  const { applications } = useLeaves();
  const navigate = useNavigate();

  // Pending final approval queue
  const pendingFinal = applications.filter(
    (a) => a.status === LEAVE_STATUSES.PENDING_HEAD_WARDEN
  );

  const approvedTotal = applications.filter((a) =>
    [
      LEAVE_STATUSES.APPROVED,
      LEAVE_STATUSES.EXIT_RECORDED,
      LEAVE_STATUSES.RETURNED,
      LEAVE_STATUSES.COMPLETED,
    ].includes(a.status)
  ).length;

  const rejectedTotal = applications.filter(
    (a) => a.status === LEAVE_STATUSES.REJECTED
  ).length;

  const activeOutside = applications.filter(
    (a) => a.status === LEAVE_STATUSES.EXIT_RECORDED
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Chief Warden Executive Console"
        subtitle={`Welcome, ${user?.name || 'Dr. Sunita Verma'} • Final Academic & Security Sanctions`}
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
            Head Authority Active
          </span>
        }
      />

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardCard
          title="Awaiting Final Sign-off"
          value={pendingFinal.length}
          icon={CheckSquare}
          color="purple"
          onClick={() => navigate('/head-warden/approvals')}
        />
        <DashboardCard
          title="Total Sanctioned Leaves"
          value={approvedTotal}
          icon={CheckCircle}
          color="emerald"
          onClick={() => navigate('/head-warden/approved')}
        />
        <DashboardCard
          title="Students Outside Campus"
          value={activeOutside}
          icon={Users}
          color="indigo"
          onClick={() => navigate('/head-warden/history')}
        />
        <DashboardCard
          title="Total Declined"
          value={rejectedTotal}
          icon={XCircle}
          color="rose"
          onClick={() => navigate('/head-warden/rejected')}
        />
      </div>

      {/* Urgent Final Approval Queue */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 font-display">
              Pending Final Authorization Queue
            </h3>
            <p className="text-xs text-slate-500">
              Parent verified & Warden recommended requests awaiting your final pass issuance
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            icon={ArrowRight}
            onClick={() => navigate('/head-warden/approvals')}
          >
            Go to Approvals
          </Button>
        </div>

        {pendingFinal.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            ✓ Excellent! No applications are pending your final sanction.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingFinal.map((app) => (
              <div
                key={app.id}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
                      {app.id}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{app.studentName}</span>
                    <span className="text-xs text-slate-500">
                      ({app.studentId} • {app.hostel})
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">
                    <strong>{app.leaveType}</strong> to {app.destination} • Travel:{' '}
                    {formatDate(app.startDate)} to {formatDate(app.endDate)}
                  </p>
                  <p className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md inline-block mt-1">
                    ✓ Warden Remark: "{app.wardenRemarks || 'Recommended'}"
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    icon={CheckSquare}
                    onClick={() => navigate('/head-warden/approvals')}
                  >
                    Sanction Pass
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
