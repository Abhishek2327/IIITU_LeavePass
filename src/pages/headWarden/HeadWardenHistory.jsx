import React, { useState } from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { StatusBadge } from '../../components/common/StatusBadge';
import { BaseModal } from '../../components/modals/BaseModal';
import { LeaveTimeline } from '../../components/leave/LeaveTimeline';
import { formatDate } from '../../utils/helpers';
import { Eye } from 'lucide-react';

export const HeadWardenHistory = () => {
  const { applications } = useLeaves();
  const [search, setSearch] = useState('');
  const [selectedApp, setSelectedApp] = useState(null);

  const filtered = applications.filter(
    (a) =>
      !search ||
      a.studentName?.toLowerCase().includes(search.toLowerCase()) ||
      a.id?.toLowerCase().includes(search.toLowerCase()) ||
      a.hostel?.toLowerCase().includes(search.toLowerCase()) ||
      a.leaveToken?.toLowerCase().includes(search.toLowerCase())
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
          <span className="text-xs text-slate-500">{r.studentId} • {r.hostel}</span>
        </div>
      ),
    },
    {
      header: 'Category & Destination',
      key: 'leaveType',
      render: (r) => (
        <div>
          <span className="font-semibold text-slate-800 block text-xs">{r.leaveType}</span>
          <span className="text-xs text-slate-500">{r.destination}</span>
        </div>
      ),
    },
    {
      header: 'Schedule',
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
        <span className="font-mono text-xs font-semibold text-slate-800">
          {r.leaveToken || '-'}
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
      render: (r) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setSelectedApp(r);
          }}
          className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 transition-colors"
          title="Inspect timeline"
        >
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave History Master Archive"
        subtitle="Complete cross-hostel records of student departures and returns"
      />

      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by student, ID, token, hostel..."
          className="w-full sm:w-96"
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        onRowClick={(row) => setSelectedApp(row)}
        emptyTitle="No records found"
      />

      {selectedApp && (
        <BaseModal
          isOpen={!!selectedApp}
          onClose={() => setSelectedApp(null)}
          title={`Application Lifecycle - ${selectedApp.id}`}
          subtitle={`${selectedApp.studentName} (${selectedApp.studentId})`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4">
            <LeaveTimeline application={selectedApp} />
          </div>
        </BaseModal>
      )}
    </div>
  );
};
