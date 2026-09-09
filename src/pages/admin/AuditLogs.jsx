import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api/adminApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { formatDateTime } from '../../utils/helpers';
import { History, Shield, CheckCircle, Smartphone } from 'lucide-react';

export const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const data = await adminApi.getAuditLogs();
    setLogs(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();

    // Listen to storage update events so every new action adds immediately to audit logs
    const handleUpdate = () => {
      loadData();
    };
    window.addEventListener('lam_storage_change', handleUpdate);
    return () => window.removeEventListener('lam_storage_change', handleUpdate);
  }, []);

  const filtered = logs.filter(
    (l) =>
      !search ||
      l.user?.toLowerCase().includes(search.toLowerCase()) ||
      l.action?.toLowerCase().includes(search.toLowerCase()) ||
      l.applicationId?.toLowerCase().includes(search.toLowerCase()) ||
      l.details?.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      header: 'Timestamp',
      key: 'timestamp',
      render: (r) => (
        <span className="font-mono text-xs text-slate-500 whitespace-nowrap">
          {formatDateTime(r.timestamp)}
        </span>
      ),
    },
    {
      header: 'User',
      key: 'user',
      render: (r) => (
        <span className="font-bold text-slate-900 text-xs sm:text-sm block">
          {r.user || 'System'}
        </span>
      ),
    },
    {
      header: 'Role',
      key: 'role',
      render: (r) => (
        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
          {r.role || 'Authority'}
        </span>
      ),
    },
    {
      header: 'Action',
      key: 'action',
      render: (r) => (
        <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
          {r.action}
        </span>
      ),
    },
    {
      header: 'App ID',
      key: 'applicationId',
      render: (r) => (
        <span className="font-mono text-xs font-bold text-slate-800">
          {r.applicationId || '-'}
        </span>
      ),
    },
    {
      header: 'Description / Audit Context',
      key: 'details',
      render: (r) => (
        <p className="text-xs text-slate-600 max-w-md">{r.details || '-'}</p>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Security Audit Trail"
        subtitle="Immutable chronological ledger of authentication, approvals, token generation, and gate scans"
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live Event Stream
          </span>
        }
      />

      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Filter audit entries by user, action, or App ID..."
          className="w-full sm:w-96"
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        emptyTitle="No audit logs found"
      />
    </div>
  );
};
