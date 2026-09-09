import React from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';

export const ApprovedLeaves = () => {
  const { applications } = useLeaves();

  const approvedList = applications.filter((a) =>
    [
      LEAVE_STATUSES.APPROVED,
      LEAVE_STATUSES.EXIT_RECORDED,
      LEAVE_STATUSES.RETURNED,
      LEAVE_STATUSES.COMPLETED,
    ].includes(a.status)
  );

  const columns = [
    {
      header: 'App ID',
      key: 'id',
      render: (r) => <span className="font-mono text-xs font-bold text-blue-600">{r.id}</span>,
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
      header: 'Leave Type & Destination',
      key: 'leaveType',
      render: (r) => (
        <div>
          <span className="font-semibold text-slate-800 block">{r.leaveType}</span>
          <span className="text-xs text-slate-500">{r.destination}</span>
        </div>
      ),
    },
    {
      header: 'Dates',
      key: 'dates',
      render: (r) => (
        <span className="text-xs text-slate-700">
          {formatDate(r.startDate)} → {formatDate(r.endDate)}
        </span>
      ),
    },
    {
      header: 'Token',
      key: 'leaveToken',
      render: (r) => (
        <span className="font-mono text-xs font-bold bg-slate-900 text-white px-2.5 py-1 rounded-md">
          {r.leaveToken || '-'}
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
        title="Approved Leaves"
        subtitle="Hostel residents authorized for travel with generated security tokens"
      />
      <DataTable
        columns={columns}
        data={approvedList}
        emptyTitle="No approved leaves"
        emptyDescription="There are currently no active or historical approved leave passes."
      />
    </div>
  );
};
