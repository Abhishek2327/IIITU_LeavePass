import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLeaves } from '../../context/LeaveContext';
import { wardenApi } from '../../services/api/wardenApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { DashboardCard } from '../../components/common/DashboardCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { formatDate } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import {
  FileText,
  PhoneCall,
  CheckCircle,
  XCircle,
  Users,
  Clock,
  ArrowRight,
  ShieldCheck,
  Building,
} from 'lucide-react';

export const WardenDashboard = () => {
  const { user } = useAuth();
  const { applications } = useLeaves();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState({
    pendingRequests: 0,
    parentVerificationPending: 0,
    approvedToday: 0,
    rejectedToday: 0,
    studentsOutside: 0,
  });

  useEffect(() => {
    const load = async () => {
      const res = await wardenApi.getDashboardMetrics(user?.hostelAssigned);
      setMetrics(res);
    };
    load();
  }, [user, applications]);

  // Urgent leave requests needing Warden's attention (Pending parent verification or pending warden approval)
  const urgentQueue = applications.filter((a) =>
    [
      LEAVE_STATUSES.PENDING_PARENT,
      LEAVE_STATUSES.PARENT_VERIFIED,
      LEAVE_STATUSES.PENDING_WARDEN,
    ].includes(a.status)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Warden Control Desk`}
        subtitle={`${user?.hostelAssigned || 'Hostel Operations'} • Managed by ${user?.name || 'Warden'}`}
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Duty Shift: Active
          </span>
        }
      />

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <DashboardCard
          title="Pending Requests"
          value={metrics.pendingRequests}
          icon={Clock}
          color="amber"
          onClick={() => navigate('/warden/requests')}
        />
        <DashboardCard
          title="Parent Verification"
          value={metrics.parentVerificationPending}
          icon={PhoneCall}
          color="blue"
          onClick={() => navigate('/warden/verification')}
        />
        <DashboardCard
          title="Approved Today"
          value={metrics.approvedToday}
          icon={CheckCircle}
          color="emerald"
          onClick={() => navigate('/warden/approved')}
        />
        <DashboardCard
          title="Rejected Today"
          value={metrics.rejectedToday}
          icon={XCircle}
          color="rose"
          onClick={() => navigate('/warden/rejected')}
        />
        <DashboardCard
          title="Students Outside"
          value={metrics.studentsOutside}
          icon={Users}
          color="indigo"
          onClick={() => navigate('/warden/requests')}
        />
      </div>

      {/* Action Queue Section */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 font-display">
              Action Required Queue
            </h3>
            <p className="text-xs text-slate-500">
              Applications requiring parent contact or warden recommendation
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            icon={ArrowRight}
            onClick={() => navigate('/warden/requests')}
          >
            Open All Requests
          </Button>
        </div>

        {urgentQueue.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            ✓ All clear! There are no pending parent verifications or requests in your queue.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {urgentQueue.map((app) => (
              <div
                key={app.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                      {app.id}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{app.studentName}</span>
                    <span className="text-xs text-slate-400">({app.studentId} • {app.room})</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    <strong>{app.leaveType}</strong> to {app.destination} ({formatDate(app.startDate)} - {formatDate(app.endDate)})
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Parent: {app.parentName} (+91 {app.parentPhone})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <StatusBadge status={app.status} />
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => navigate('/warden/requests')}
                  >
                    Review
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
