import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api/adminApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { DashboardCard } from '../../components/common/DashboardCard';
import { BarChart3, TrendingUp, ShieldCheck, PieChart } from 'lucide-react';

export const HeadWardenReports = () => {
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
        <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel Leave Analytics & Reports"
        subtitle="High-level trends, reason distribution, and hostel return compliance"
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <DashboardCard
          title="Average Approval Rate"
          value="91.4%"
          subtitle="9.6% rejected on exam/disciplinary basis"
          icon={ShieldCheck}
          color="emerald"
        />
        <DashboardCard
          title="Peak Travel Days"
          value="Friday - Monday"
          subtitle="Weekend home visits account for 64%"
          icon={TrendingUp}
          color="blue"
        />
        <DashboardCard
          title="On-Time Return Ratio"
          value="98.3%"
          subtitle="1.7% reported delayed curfew arrival"
          icon={BarChart3}
          color="purple"
        />
      </div>

      {/* Distribution by Category */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 font-display">
                Leave Applications by Reason
              </h3>
              <p className="text-xs text-slate-500">Distribution across 5 primary categories</p>
            </div>
            <PieChart className="w-5 h-5 text-purple-600" />
          </div>

          <div className="space-y-4">
            {reports.leaveTypesDistribution.map((item) => (
              <div key={item.type}>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-700">{item.type}</span>
                  <span className="text-slate-500">
                    {item.count} applications ({item.percent}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full ${item.color}`}
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Monthly Volumes */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 font-display">
                Monthly Application Trends
              </h3>
              <p className="text-xs text-slate-500">Approved vs Rejected ratio</p>
            </div>
            <BarChart3 className="w-5 h-5 text-blue-600" />
          </div>

          <div className="grid grid-cols-6 gap-2 h-44 items-end pt-4 px-2">
            {reports.monthlyTrends.map((m) => {
              const heightPct = Math.min(100, Math.round((m.total / 100) * 100));
              return (
                <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-bold text-slate-700">{m.total}</span>
                  <div
                    className="w-full max-w-[32px] bg-gradient-to-t from-blue-600 to-indigo-500 rounded-t-lg transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-xs font-medium text-slate-400 mt-1">{m.month}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hostel Comparison Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
        <h3 className="text-base font-bold text-slate-900 font-display mb-4">
          Hostel Facility Leave Summary
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                <th className="pb-3">Hostel Facility</th>
                <th className="pb-3">Currently Outside</th>
                <th className="pb-3">Completed Leaves</th>
                <th className="pb-3 text-right">Curfew Compliance Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.hostelComparison.map((h) => (
                <tr key={h.name} className="hover:bg-slate-50">
                  <td className="py-3 font-semibold text-slate-900">{h.name}</td>
                  <td className="py-3">
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-xs">
                      {h.active} students
                    </span>
                  </td>
                  <td className="py-3 text-slate-600">{h.completed} leaves</td>
                  <td className="py-3 text-right font-bold text-emerald-600 font-mono">
                    {h.returnRate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
