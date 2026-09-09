import React, { useState } from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/helpers';

export const GateHistory = () => {
  const { applications } = useLeaves();
  const [search, setSearch] = useState('');

  const completedList = applications.filter((a) => a.exitRecordedAt || a.returnRecordedAt);

  const filtered = completedList.filter(
    (a) =>
      !search ||
      a.studentName?.toLowerCase().includes(search.toLowerCase()) ||
      a.leaveToken?.toLowerCase().includes(search.toLowerCase()) ||
      a.studentId?.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      header: 'Token',
      key: 'token',
      render: (r) => (
        <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
          {r.leaveToken}
        </span>
      ),
    },
    {
      header: 'Student',
      key: 'student',
      render: (r) => (
        <div>
          <span className="font-bold text-slate-900 block">{r.studentName}</span>
          <span className="text-xs text-slate-500">{r.studentId} • Room {r.room}</span>
        </div>
      ),
    },
    {
      header: 'Departure',
      key: 'exit',
      render: (r) => (
        <span className="text-xs font-mono text-slate-700">
          {r.exitRecordedAt ? formatDateTime(r.exitRecordedAt) : '-'}
        </span>
      ),
    },
    {
      header: 'Arrival / Return',
      key: 'return',
      render: (r) => (
        <span className="text-xs font-mono text-slate-700">
          {r.returnRecordedAt ? formatDateTime(r.returnRecordedAt) : 'Still outside'}
        </span>
      ),
    },
    {
      header: 'Status',
      key: 'status',
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gate Security Ledger"
        subtitle="Full log of all gate scanner interactions, check-outs, and check-ins"
      />

      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by student, ID or token..."
          className="w-full sm:w-80"
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        emptyTitle="No gate history"
        emptyDescription="No student check-out or check-in records found."
      />
    </div>
  );
};
