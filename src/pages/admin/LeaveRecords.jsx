import React, { useState } from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { Select } from '../../components/forms/Select';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { HOSTELS } from '../../utils/constants';
import { Download, FileSpreadsheet } from 'lucide-react';

export const LeaveRecords = () => {
  const { applications } = useLeaves();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [hostelFilter, setHostelFilter] = useState('All');

  const filtered = applications.filter((app) => {
    const matchesSearch =
      !search ||
      app.studentName?.toLowerCase().includes(search.toLowerCase()) ||
      app.studentId?.toLowerCase().includes(search.toLowerCase()) ||
      app.id?.toLowerCase().includes(search.toLowerCase()) ||
      app.leaveToken?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'All' || app.status === statusFilter;
    const matchesHostel = hostelFilter === 'All' || app.hostel === hostelFilter;

    return matchesSearch && matchesStatus && matchesHostel;
  });

  const exportCSV = () => {
    const headers = ['App ID', 'Student Name', 'Roll ID', 'Hostel', 'Category', 'Start Date', 'End Date', 'Status', 'Token'];
    const rows = filtered.map((a) => [
      a.id,
      `"${a.studentName}"`,
      a.studentId,
      `"${a.hostel}"`,
      a.leaveType,
      a.startDate,
      a.endDate,
      a.status,
      a.leaveToken || '',
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `college_leaves_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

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
      header: 'Hostel Facility',
      key: 'hostel',
      render: (r) => <span className="text-xs text-slate-700">{r.hostel}</span>,
    },
    {
      header: 'Category & Destination',
      key: 'leaveType',
      render: (r) => (
        <div>
          <span className="text-xs font-semibold text-slate-800 block">{r.leaveType}</span>
          <span className="text-xs text-slate-400">{r.destination}</span>
        </div>
      ),
    },
    {
      header: 'Travel Window',
      key: 'dates',
      render: (r) => (
        <span className="text-xs text-slate-700">
          {formatDate(r.startDate)} → {formatDate(r.endDate)}
        </span>
      ),
    },
    {
      header: 'Pass Token',
      key: 'leaveToken',
      render: (r) => (
        <span className="font-mono text-xs font-bold text-slate-900">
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
        title="College Leave Master Records"
        subtitle="Global audit directory of student travel sanctions across all academic departments"
        actions={
          <Button variant="outline" icon={Download} onClick={exportCSV}>
            Export to CSV
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search student, ID, token..."
          className="w-full"
        />

        <Select
          value={hostelFilter}
          onChange={(e) => setHostelFilter(e.target.value)}
          options={[
            { value: 'All', label: 'All Hostels' },
            ...HOSTELS.map((h) => ({ value: h.name, label: h.name })),
          ]}
        />

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { value: 'All', label: 'All Statuses' },
            { value: 'Pending Parent Verification', label: 'Pending Parent' },
            { value: 'Parent Verified', label: 'Parent Verified' },
            { value: 'Pending Warden Approval', label: 'Pending Warden' },
            { value: 'Pending Head Warden Approval', label: 'Pending Head Warden' },
            { value: 'Approved', label: 'Approved' },
            { value: 'Exit Recorded', label: 'Exit Recorded' },
            { value: 'Completed', label: 'Completed' },
            { value: 'Rejected', label: 'Rejected' },
          ]}
        />
      </div>

      <DataTable columns={columns} data={filtered} emptyTitle="No records found" />
    </div>
  );
};
