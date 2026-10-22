import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api/adminApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { DashboardCard } from '../../components/common/DashboardCard';
import {
  BarChart3,
  TrendingUp,
  PieChart,
  CheckCircle,
  Clock,
} from 'lucide-react';

export const AdminReports = () => {
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    adminApi.getReportsData().then((data) => {
      if (!ignore) {
        setReports(data);
        setLoading(false);
      }
    });
    return () => {
      ignore = true;
    };
  }, []);

  if (loading || !reports) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Analytics & Leave Reports"
        subtitle="Semester trends, reason distributions, compliance benchmarks, and approval velocity"
      />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardCard
          title="Applications Processed"
          value="372"
          subtitle="Across all semesters"
          icon={BarChart3}
          color="blue"
        />
        <DashboardCard
          title="Approval Rate"
          value="91.4%"
          subtitle="Highest: Gargi Hostel (94%)"
          icon={CheckCircle}
          color="emerald"
        />
        <DashboardCard
          title="Peak Departure Time"
          value="06:00 - 09:00"
          subtitle="Morning gate departures"
          icon={Clock}
          color="purple"
        />
        <DashboardCard
          title="Curfew Violations"
          value="< 1.2%"
          subtitle="Timely hostel returns"
          icon={TrendingUp}
          color="emerald"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Applications by Month (Bar visualization) */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 font-display">
                Applications by Month
              </h3>
              <p className="text-xs text-slate-500">6-Month volume comparison</p>
            </div>
            <BarChart3 className="w-5 h-5 text-blue-600" />
          </div>

          <div className="grid grid-cols-6 gap-3 h-52 items-end pt-4 px-2">
            {reports.monthlyTrends.map((m) => {
              const heightPct = Math.min(100, Math.round((m.total / 100) * 100));
              return (
                <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[11px] font-bold text-slate-800">{m.total}</span>
                  <div
                    className="w-full max-w-[36px] bg-gradient-to-t from-blue-700 to-blue-500 rounded-t-xl transition-all shadow-sm shadow-blue-500/20"
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-xs font-semibold text-slate-500 mt-1">{m.month}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Leave Types Distribution */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 font-display">
                Leave Types Distribution
              </h3>
              <p className="text-xs text-slate-500">Percentage share by requested purpose</p>
            </div>
            <PieChart className="w-5 h-5 text-indigo-600" />
          </div>

          <div className="space-y-4 pt-2">
            {reports.leaveTypesDistribution.map((item) => (
              <div key={item.type}>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-700">{item.type}</span>
                  <span className="text-slate-500">
                    {item.count} leaves ({item.percent}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                  <div
                    className={`h-3 rounded-full ${item.color} transition-all`}
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
