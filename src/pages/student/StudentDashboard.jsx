import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { studentApi } from '../../services/api/studentApi';
import { DashboardCard } from '../../components/common/DashboardCard';
import { PageHeader } from '../../components/layout/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { formatDate } from '../../utils/helpers';
import {
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  QrCode,
  PlusCircle,
  ArrowRight,
  Calendar,
  MapPin,
} from 'lucide-react';

export const StudentDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState({
    stats: { total: 0, pending: 0, approved: 0, rejected: 0, active: 0 },
    recentApplications: [],
    activeLeave: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await studentApi.getDashboardSummary();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to retrieve dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const { stats, recentApplications, activeLeave } = data;
  const studentDisplayId = user?.studentId || user?.rollNumber || 'ID';
  const studentRoom = user?.room || user?.roomNo || 'Room';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'Student'}!`}
        subtitle={`${user?.hostel || 'Hostel'} • Room ${studentRoom} • ID: ${studentDisplayId}`}
        actions={
          <Button
            variant="primary"
            icon={PlusCircle}
            onClick={() => navigate('/student/apply')}
            className="shadow-md shadow-blue-500/20"
          >
            Apply for Leave
          </Button>
        }
      />

      {/* Error state alert banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button size="sm" variant="outline" onClick={loadDashboard}>
            Retry
          </Button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !error && (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Main content when not loading */}
      {!loading && (
        <>
          {/* Active Leave Callout */}
          {activeLeave && (
            <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 border border-blue-800/60">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    ACTIVE LEAVE PASS
                  </span>
                  <span className="text-xs text-blue-200">
                    Token: <strong className="text-white font-mono">{activeLeave.leaveToken}</strong>
                  </span>
                </div>
                <h3 className="text-xl font-bold font-display text-white">
                  {activeLeave.leaveType} to {activeLeave.destination}
                </h3>
                <div className="flex flex-wrap items-center gap-4 text-xs text-blue-200">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-blue-400" />
                    {formatDate(activeLeave.startDate)} - {formatDate(activeLeave.endDate)}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-blue-400" />
                    {activeLeave.destination}
                  </span>
                  <span>
                    Status: <strong className="text-white">{activeLeave.status}</strong>
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  className="bg-white/10 hover:bg-white/20 text-white border-white/20"
                  icon={QrCode}
                  onClick={() => navigate(`/student/applications/${activeLeave.id}`)}
                >
                  View QR Pass
                </Button>
              </div>
            </div>
          )}

          {/* Metrics Row */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <DashboardCard title="Total Applications" value={stats.total} icon={FileText} color="blue" onClick={() => navigate('/student/applications')} />
            <DashboardCard title="Pending Approval" value={stats.pending} icon={Clock} color="amber" onClick={() => navigate('/student/applications?status=Pending')} />
            <DashboardCard title="Approved" value={stats.approved} icon={CheckCircle} color="emerald" />
            <DashboardCard title="Rejected" value={stats.rejected} icon={XCircle} color="rose" />
            <DashboardCard title="Active Outside" value={stats.active} icon={QrCode} color="indigo" />
          </div>

          {/* Recent Applications Section */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-display">Recent Leave Applications</h3>
                <p className="text-xs text-slate-500">Track current status and supervisor remarks</p>
              </div>
              <Button variant="ghost" size="sm" icon={ArrowRight} onClick={() => navigate('/student/applications')}>
                View All
              </Button>
            </div>

            {recentApplications.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">
                No applications submitted yet. Click "Apply for Leave" to get started.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentApplications.map((app) => (
                  <div
                    key={app.id}
                    onClick={() => navigate(`/student/applications/${app.id}`)}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 p-2 rounded-xl cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-600">{app.id}</span>
                        <span className="text-sm font-semibold text-slate-800">{app.leaveType}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatDate(app.startDate)} to {formatDate(app.endDate)} • Destination: {app.destination}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={app.status} />
                      <ArrowRight className="w-4 h-4 text-slate-400 hidden sm:block" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
