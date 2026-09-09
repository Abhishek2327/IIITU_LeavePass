import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { Select } from '../../components/forms/Select';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { formatDate } from '../../utils/helpers';
import { PlusCircle, Eye, Calendar, QrCode } from 'lucide-react';

export const MyApplications = () => {
  const { user } = useAuth();
  const { applications, loading } = useLeaves();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Filter to logged in student
  const studentApps = applications.filter((a) => a.studentId === user?.studentId);

  const filtered = studentApps.filter((app) => {
    const matchesSearch =
      !search ||
      app.id.toLowerCase().includes(search.toLowerCase()) ||
      app.leaveType.toLowerCase().includes(search.toLowerCase()) ||
      app.destination?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'All' || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const columns = [
    {
      header: 'App ID',
      key: 'id',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-md border border-blue-100">
          {row.id}
        </span>
      ),
    },
    {
      header: 'Leave Type',
      key: 'leaveType',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900 block">{row.leaveType}</span>
          <span className="text-xs text-slate-500">{row.destination}</span>
        </div>
      ),
    },
    {
      header: 'Duration',
      key: 'dates',
      render: (row) => (
        <div className="text-xs text-slate-700">
          <span className="font-medium block">{formatDate(row.startDate)} → {formatDate(row.endDate)}</span>
          <span className="text-slate-400">
            {row.startTime || '08:00 AM'} - {row.expectedReturnTime || '08:00 PM'}
          </span>
        </div>
      ),
    },
    {
      header: 'Submitted',
      key: 'submittedAt',
      render: (row) => (
        <span className="text-xs text-slate-500">{formatDate(row.submittedAt)}</span>
      ),
    },
    {
      header: 'Current Stage',
      key: 'stage',
      render: (row) => {
        const lastHistory = row.history?.[row.history.length - 1];
        return (
          <span className="text-xs font-medium text-slate-600">
            {lastHistory?.stage || row.status}
          </span>
        );
      },
    },
    {
      header: 'Status',
      key: 'status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      header: 'Action',
      key: 'action',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          icon={row.leaveToken ? QrCode : Eye}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/student/applications/${row.id}`);
          }}
        >
          {row.leaveToken ? 'View Pass' : 'Details'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Leave Applications"
        subtitle="Manage and track your hostel leave passes and approval journey"
        actions={
          <Button
            variant="primary"
            icon={PlusCircle}
            onClick={() => navigate('/student/apply')}
            className="shadow-sm shadow-blue-500/20"
          >
            New Application
          </Button>
        }
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by ID, type or destination..."
          className="w-full sm:w-80"
        />

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'All', label: 'All Statuses' },
              { value: 'Pending Parent Verification', label: 'Pending Parent Verification' },
              { value: 'Parent Verified', label: 'Parent Verified' },
              { value: 'Pending Warden Approval', label: 'Pending Warden Approval' },
              { value: 'Pending Head Warden Approval', label: 'Pending Head Warden' },
              { value: 'Approved', label: 'Approved (Pass Issued)' },
              { value: 'Exit Recorded', label: 'Exit Recorded' },
              { value: 'Completed', label: 'Completed' },
              { value: 'Rejected', label: 'Rejected' },
            ]}
            className="w-full sm:w-56"
          />
        </div>
      </div>

      {/* Applications Data Table */}
      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        onRowClick={(row) => navigate(`/student/applications/${row.id}`)}
        emptyTitle="No applications found"
        emptyDescription={
          search || statusFilter !== 'All'
            ? 'No leave applications match your search criteria.'
            : "You haven't submitted any leave applications yet."
        }
      />
    </div>
  );
};
