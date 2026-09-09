import React from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { formatDate } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import { AlertCircle } from 'lucide-react';

export const RejectedLeaves = () => {
  const { applications } = useLeaves();

  const rejectedList = applications.filter(
    (a) => a.status === LEAVE_STATUSES.REJECTED
  );

  const columns = [
    {
      header: 'App ID',
      key: 'id',
      render: (r) => <span className="font-mono text-xs font-bold text-rose-600">{r.id}</span>,
    },
    {
      header: 'Student',
      key: 'studentName',
      render: (r) => (
        <div>
          <span className="font-bold text-slate-900 block">{r.studentName}</span>
          <span className="text-xs text-slate-500">{r.studentId} • Room {r.room}</span>
        </div>
      ),
    },
    {
      header: 'Requested Destination',
      key: 'destination',
      render: (r) => (
        <div>
          <span className="font-semibold text-slate-800 text-xs block">{r.destination}</span>
          <span className="text-[11px] text-slate-500">{r.leaveType}</span>
        </div>
      ),
    },
    {
      header: 'Reason for Rejection',
      key: 'rejectionReason',
      render: (r) => (
        <div className="max-w-md">
          <p className="text-xs text-rose-800 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
            {r.rejectionReason}
          </p>
          <span className="text-[10px] text-slate-400 mt-1 block">
            Rejected by: {r.rejectedBy || 'Warden'}
          </span>
        </div>
      ),
    },
    {
      header: 'Date',
      key: 'rejectedAt',
      render: (r) => (
        <span className="text-xs text-slate-500">{formatDate(r.rejectedAt || r.submittedAt)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rejected Leaves"
        subtitle="Historical archive of unapproved and declined leave applications with recorded justifications"
      />
      <DataTable
        columns={columns}
        data={rejectedList}
        emptyTitle="No rejected leaves"
        emptyDescription="No applications have been rejected."
      />
    </div>
  );
};
