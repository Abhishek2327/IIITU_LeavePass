import React, { useState } from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import { CalendarCheck, DoorOpen, ExternalLink } from 'lucide-react';

export const ActiveLeaves = () => {
  const { applications } = useLeaves();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  // Active leaves: either Approved (ready to exit) or Exit Recorded (outside)
  const activeList = applications.filter((a) =>
    [LEAVE_STATUSES.APPROVED, LEAVE_STATUSES.EXIT_RECORDED].includes(a.status)
  );

  const filtered = activeList.filter(
    (a) =>
      !search ||
      a.studentName?.toLowerCase().includes(search.toLowerCase()) ||
      a.studentId?.toLowerCase().includes(search.toLowerCase()) ||
      a.leaveToken?.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      header: 'Token',
      key: 'leaveToken',
      render: (r) => (
        <span className="font-mono text-xs font-bold bg-slate-900 text-white px-2 py-1 rounded-md">
          {r.leaveToken}
        </span>
      ),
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
      header: 'Destination',
      key: 'destination',
      render: (r) => (
        <span className="text-xs text-slate-700">{r.destination}</span>
      ),
    },
    {
      header: 'Exit Log',
      key: 'exit',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {r.exitRecordedAt ? formatDateTime(r.exitRecordedAt) : 'Not departed yet'}
        </span>
      ),
    },
    {
      header: 'Status',
      key: 'status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      header: 'Action',
      key: 'action',
      align: 'right',
      render: (r) => {
        if (r.status === LEAVE_STATUSES.APPROVED) {
          return (
            <Button
              size="sm"
              variant="primary"
              icon={DoorOpen}
              onClick={() => navigate(`/security/scan?token=${r.leaveToken}`)}
            >
              Scan Exit
            </Button>
          );
        }
        return (
          <Button
            size="sm"
            variant="success"
            icon={CalendarCheck}
            onClick={() => navigate(`/security/returns?token=${r.leaveToken}`)}
          >
            Check-In
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Active Gate Authorizations"
        subtitle="Students permitted for movement today and currently active off campus"
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            {activeList.length} Active
          </span>
        }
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
        emptyTitle="No active leaves"
        emptyDescription="No students are authorized or currently outside campus."
      />
    </div>
  );
};
