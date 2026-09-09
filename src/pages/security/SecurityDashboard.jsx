import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLeaves } from '../../context/LeaveContext';
import { securityApi } from '../../services/api/securityApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { DashboardCard } from '../../components/common/DashboardCard';
import { Button } from '../../components/common/Button';
import { formatDate, formatDateTime } from '../../utils/helpers';
import {
  ScanLine,
  DoorOpen,
  CalendarCheck,
  Users,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';

export const SecurityDashboard = () => {
  const { user } = useAuth();
  const { applications } = useLeaves();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState({
    outsideCount: 0,
    approvedToday: 0,
    exitsToday: 0,
    returnsToday: 0,
    invalidScans: 0,
  });

  useEffect(() => {
    const load = async () => {
      const res = await securityApi.getMetrics();
      setMetrics(res);
    };
    load();
  }, [applications]);

  // Students currently outside
  const outsideStudents = applications.filter((a) => a.status === 'Exit Recorded');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gate Security Control Terminal"
        subtitle={`Terminal: ${user?.assignedGate || 'Gate #1 (Main Entrance)'} • Duty Guard: ${user?.name || 'Vikram Singh'}`}
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            Scanner Active
          </span>
        }
        actions={
          <Button
            variant="primary"
            icon={ScanLine}
            onClick={() => navigate('/security/scan')}
            className="shadow-lg shadow-blue-500/25 bg-blue-600 hover:bg-blue-700 text-base py-2.5"
          >
            Launch QR Scanner
          </Button>
        }
      />

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <DashboardCard
          title="Approved Leaves Today"
          value={metrics.approvedToday}
          icon={ShieldCheck}
          color="blue"
          onClick={() => navigate('/security/active')}
        />
        <DashboardCard
          title="Students Outside"
          value={outsideStudents.length}
          icon={Users}
          color="amber"
          subtitle="Currently off-campus"
          onClick={() => navigate('/security/active')}
        />
        <DashboardCard
          title="Exits Recorded"
          value={metrics.exitsToday}
          icon={DoorOpen}
          color="indigo"
          onClick={() => navigate('/security/exits')}
        />
        <DashboardCard
          title="Returns Today"
          value={metrics.returnsToday}
          icon={CalendarCheck}
          color="emerald"
          onClick={() => navigate('/security/returns')}
        />
        <DashboardCard
          title="Invalid Scans"
          value={metrics.invalidScans}
          icon={AlertTriangle}
          color="rose"
        />
      </div>

      {/* Quick Launch Terminal Banner */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl border border-slate-800">
        <div className="space-y-2 text-center md:text-left">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30 uppercase tracking-wider inline-block">
            Gate Entry & Exit Verification
          </span>
          <h2 className="text-2xl font-bold font-display">
            Fast Optical Scanner & Token Validation
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Scan the digital QR code presented on the student's mobile phone or enter their 6-digit alphanumeric leave token to authorize departure or check-in.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          <Button
            variant="primary"
            size="lg"
            icon={ScanLine}
            onClick={() => navigate('/security/scan')}
            className="w-full sm:w-auto text-sm font-bold bg-blue-600 hover:bg-blue-500 shadow-xl"
          >
            Open Scanner Terminal
          </Button>
          <Button
            variant="outline"
            size="lg"
            icon={CalendarCheck}
            onClick={() => navigate('/security/returns')}
            className="w-full sm:w-auto text-sm text-white bg-slate-800 hover:bg-slate-700 border-slate-700"
          >
            Check-In Returning Student
          </Button>
        </div>
      </div>

      {/* Currently Outside Table Preview */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 font-display">
              Students Currently Off Campus ({outsideStudents.length})
            </h3>
            <p className="text-xs text-slate-500">Live roster of students who passed the exit gate</p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            icon={ArrowRight}
            onClick={() => navigate('/security/active')}
          >
            View Full List
          </Button>
        </div>

        {outsideStudents.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            No students currently outside. All departed students have returned or none exited yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {outsideStudents.map((s) => (
              <div
                key={s.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{s.studentName}</span>
                    <span className="font-mono text-xs text-blue-600 font-semibold">
                      ({s.studentId})
                    </span>
                    <span className="text-xs text-slate-400">{s.hostel} • Room {s.room}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Departed: <strong>{formatDateTime(s.exitRecordedAt)}</strong> • Expected back:{' '}
                    <strong>{formatDate(s.endDate)} {s.expectedReturnTime}</strong>
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="success"
                  icon={CalendarCheck}
                  onClick={() => navigate(`/security/returns?token=${s.leaveToken}`)}
                >
                  Record Return
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
