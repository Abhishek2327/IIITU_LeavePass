import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminApi } from '../../services/api/adminApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { DashboardCard } from '../../components/common/DashboardCard';
import { Button } from '../../components/common/Button';
import {
  Users,
  ShieldAlert,
  ShieldCheck,
  Building2,
  Lock,
  ClipboardList,
  DoorOpen,
  ArrowRight,
  Activity,
  AlertTriangle,
} from 'lucide-react';

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStats = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await adminApi.getDashboardStats();
      setStats(data);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load dashboard statistics.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadStats({ silent: true });
      }
    };
    const handleFocus = () => loadStats({ silent: true });
    const handleStorageChange = () => loadStats({ silent: true });

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('lam_storage_change', handleStorageChange);

    const intervalId = setInterval(() => {
      loadStats({ silent: true });
    }, 15000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('lam_storage_change', handleStorageChange);
      clearInterval(intervalId);
    };
  }, [loadStats]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Administrator Overview"
        subtitle="System Operations • Signed in as Dr. Prince Sharma"
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
            Full Admin Privileges
          </span>
        }
      />

      {/* Error / Loading / Metric Cards Row */}
      {error ? (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-rose-800 text-sm">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => loadStats()}>
            Retry
          </Button>
        </div>
      ) : loading && !stats ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl bg-slate-100 animate-pulse border border-slate-200/70"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <DashboardCard
            title="Total Students"
            value={stats?.totalStudents ?? 0}
            icon={Users}
            color="blue"
            onClick={() => navigate('/admin/students')}
          />
          <DashboardCard
            title="Hostel Wardens"
            value={stats?.totalWardens ?? 0}
            icon={ShieldAlert}
            color="purple"
            onClick={() => navigate('/admin/wardens')}
          />
          <DashboardCard
            title="Security Guards"
            value={stats?.securityGuards ?? 0}
            icon={ShieldCheck}
            color="emerald"
            onClick={() => navigate('/admin/guards')}
          />
          <DashboardCard
            title="Active Leaves"
            value={stats?.activeLeaves ?? 0}
            icon={DoorOpen}
            color="indigo"
            onClick={() => navigate('/admin/leaves')}
          />
          <DashboardCard
            title="Pending Queue"
            value={stats?.pendingApplications ?? 0}
            icon={Activity}
            color="amber"
            onClick={() => navigate('/admin/leaves')}
          />
          <DashboardCard
            title="Completed Leaves"
            value={stats?.completedLeaves ?? 0}
            icon={ClipboardList}
            color="slate"
            onClick={() => navigate('/admin/leaves')}
          />
        </div>
      )}

      {/* Admin Quick Action Hub */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Module 1: Master Directory */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 font-display">Directory Management</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Create, edit, assign hostels, or activate/deactivate students, wardens, and gate staff.
            </p>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate('/admin/students')}>
              Students
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate('/admin/wardens')}>
              Wardens
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate('/admin/guards')}>
              Guards
            </Button>
          </div>
        </div>

        {/* Module 2: Hostels & Facilities */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 font-display">Hostels & Capacity</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Manage residential facilities, room capacities, warden assignments, and occupancy levels.
            </p>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100">
            <Button size="sm" variant="primary" icon={ArrowRight} onClick={() => navigate('/admin/hostels')}>
              Open Hostel Facilities
            </Button>
          </div>
        </div>

        {/* Module 3: Security & Audit Controls */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 font-display">Security & Governance</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Configure fine-grained role permissions and inspect immutable real-time audit logs.
            </p>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate('/admin/permissions')}>
              Permissions Matrix
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate('/admin/audit')}>
              Audit Trail
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
