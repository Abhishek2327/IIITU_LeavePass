import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminApi } from '../../services/api/adminApi';
import { useAuth } from '../../context/AuthContext';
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
  BarChart3,
  History,
  DoorOpen,
  ArrowRight,
  TrendingUp,
  Activity,
} from 'lucide-react';

export const AdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalWardens: 0,
    securityGuards: 0,
    activeLeaves: 0,
    pendingApplications: 0,
    completedLeaves: 0,
  });

  useEffect(() => {
    const load = async () => {
      const res = await adminApi.getDashboardStats();
      setStats(res);
    };
    load();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Administrator Overview"
        subtitle={`System Operations • Signed in as ${user?.name || 'Dean of Student Affairs'}`}
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
            Full Admin Privileges
          </span>
        }
      />

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <DashboardCard
          title="Total Students"
          value={stats.totalStudents}
          icon={Users}
          color="blue"
          onClick={() => navigate('/admin/students')}
        />
        <DashboardCard
          title="Hostel Wardens"
          value={stats.totalWardens}
          icon={ShieldAlert}
          color="purple"
          onClick={() => navigate('/admin/wardens')}
        />
        <DashboardCard
          title="Security Guards"
          value={stats.securityGuards}
          icon={ShieldCheck}
          color="emerald"
          onClick={() => navigate('/admin/guards')}
        />
        <DashboardCard
          title="Active Leaves"
          value={stats.activeLeaves}
          icon={DoorOpen}
          color="indigo"
          onClick={() => navigate('/admin/leaves')}
        />
        <DashboardCard
          title="Pending Queue"
          value={stats.pendingApplications}
          icon={Activity}
          color="amber"
          onClick={() => navigate('/admin/leaves')}
        />
        <DashboardCard
          title="Completed Leaves"
          value={stats.completedLeaves}
          icon={ClipboardList}
          color="slate"
          onClick={() => navigate('/admin/leaves')}
        />
      </div>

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
