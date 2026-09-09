import React from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { DoorOpen } from 'lucide-react';

export const ExitRecords = () => {
  const { applications } = useLeaves();

  // All records where exit was logged
  const exitList = applications.filter((a) => a.exitRecordedAt);

  const columns = [
    {
      header: 'Exit Timestamp',
      key: 'exitRecordedAt',
      render: (r) => (
        <span className="font-mono text-xs font-bold text-slate-900 block">
          {formatDateTime(r.exitRecordedAt)}
        </span>
      ),
    },
    {
      header: 'Student',
      key: 'studentName',
      render: (r) => (
        <div>
          <span className="font-bold text-slate-900 block">{r.studentName}</span>
          <span className="text-xs text-slate-500">{r.studentId} • {r.hostel}</span>
        </div>
      ),
    },
    {
      header: 'Token',
      key: 'token',
      render: (r) => (
        <span className="font-mono text-xs font-semibold bg-slate-100 text-slate-800 px-2 py-1 rounded">
          {r.leaveToken}
        </span>
      ),
    },
    {
      header: 'Exit Gate & Officer',
      key: 'gate',
      render: (r) => (
        <div className="text-xs text-slate-700">
          <span className="font-medium block">{r.exitGate || 'Gate #1'}</span>
          <span className="text-slate-400">By: {r.exitSecurityGuard || 'Officer'}</span>
        </div>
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
        title="Campus Exit Log"
        subtitle="Chronological record of student departures verified through gate scanners"
      />
      <DataTable
        columns={columns}
        data={exitList}
        emptyTitle="No exits logged"
        emptyDescription="No student departures have been recorded through the gate terminal yet."
      />
    </div>
  );
};
