import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { parentApi } from '../../services/api/parentApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { SearchBar } from '../../components/tables/SearchBar';
import { Select } from '../../components/forms/Select';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { LEAVE_TYPES } from '../../utils/constants';
import {
  History,
  DoorOpen,
  CalendarCheck,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  MapPin,
} from 'lucide-react';

export const StudentMovementHistory = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadRecords = useCallback(() => {
    let ignore = false;
    parentApi.getMovementHistory(user?.id, {
      status: statusFilter,
      leaveType: typeFilter,
      startDate,
      endDate,
      search,
    })
      .then((data) => {
        if (!ignore) setRecords(data);
      })
      .catch((err) => {
        if (!ignore) console.error(err);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [user?.id, statusFilter, typeFilter, startDate, endDate, search]);

  useEffect(() => {
    const cleanup = loadRecords();
    window.addEventListener('lam_storage_change', loadRecords);
    return () => {
      cleanup?.();
      window.removeEventListener('lam_storage_change', loadRecords);
    };
  }, [loadRecords]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Approved — Not Yet Exited':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="w-3.5 h-3.5" />
            Approved — Not Yet Exited
          </span>
        );
      case 'Currently Outside':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-300 ring-2 ring-amber-400/20">
            <DoorOpen className="w-3.5 h-3.5 animate-pulse" />
            Currently Outside
          </span>
        );
      case 'Overdue':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-300 ring-2 ring-rose-400/20">
            <AlertTriangle className="w-3.5 h-3.5" />
            Overdue Return
          </span>
        );
      case 'Returned':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
            <CalendarCheck className="w-3.5 h-3.5" />
            Returned
          </span>
        );
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle className="w-3.5 h-3.5" />
            Completed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Movement History"
        subtitle="Official gate check-in & check-out audit records for your linked student"
        actions={
          <Button
            variant="outline"
            icon={DoorOpen}
            onClick={() => navigate('/parent/active-leaves')}
          >
            Active Leaves Outside
          </Button>
        }
      />

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by ID, destination, or leave category..."
            className="w-full md:w-80"
          />

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'All', label: 'All Statuses' },
                { value: 'Approved — Not Yet Exited', label: 'Approved — Not Yet Exited' },
                { value: 'Currently Outside', label: 'Currently Outside' },
                { value: 'Overdue', label: 'Overdue' },
                { value: 'Returned', label: 'Returned' },
                { value: 'Completed', label: 'Completed' },
              ]}
              className="w-full sm:w-56"
            />

            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={[
                { value: 'All', label: 'All Leave Types' },
                ...LEAVE_TYPES.map((t) => ({ value: t, label: t })),
              ]}
              className="w-full sm:w-44"
            />
          </div>
        </div>

        {/* Date Range Row */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-500">From Date:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-500">To Date:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {(startDate || endDate || search || statusFilter !== 'All' || typeFilter !== 'All') && (
            <button
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setSearch('');
                setStatusFilter('All');
                setTypeFilter('All');
              }}
              className="text-xs text-blue-600 hover:text-blue-800 font-semibold ml-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Content: Responsive Table on Desktop, Cards on Mobile */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : records.length === 0 ? (
        <EmptyState
          icon={History}
          title="No movement records found"
          description="No student travel or gate movements match your selected filter criteria."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setStatusFilter('All');
            setTypeFilter('All');
            setStartDate('');
            setEndDate('');
          }}
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden lg:block bg-white rounded-3xl border border-slate-200/80 shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-4 px-6">Application ID</th>
                    <th className="py-4 px-4">Leave Type & Destination</th>
                    <th className="py-4 px-4">Approved Schedule</th>
                    <th className="py-4 px-4">Actual Gate Exit</th>
                    <th className="py-4 px-4">Actual Gate Return</th>
                    <th className="py-4 px-4 text-center">Movement Status</th>
                    <th className="py-4 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => navigate(`/parent/verification-requests/${row.id}`)}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-6 font-mono text-xs font-bold text-blue-600">
                        {row.id}
                      </td>
                      <td className="py-4 px-4">
                        <span className="font-bold text-slate-900 block">{row.leaveType}</span>
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {row.destination}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-700">
                        <div>
                          <span>Depart: {formatDate(row.startDate)}</span>
                        </div>
                        <div className="text-slate-500">
                          Return: {formatDate(row.endDate)} • {row.expectedReturnTime || '20:00'}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs">
                        {row.exitRecordedAt ? (
                          <span className="font-semibold text-slate-800">
                            {formatDateTime(row.exitRecordedAt)}
                            {row.exitGate && (
                              <span className="text-[11px] text-slate-400 block font-normal">
                                {row.exitGate}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Not exited yet</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-xs">
                        {row.returnRecordedAt ? (
                          <span className="font-semibold text-slate-800">
                            {formatDateTime(row.returnRecordedAt)}
                            {row.returnGate && (
                              <span className="text-[11px] text-slate-400 block font-normal">
                                {row.returnGate}
                              </span>
                            )}
                          </span>
                        ) : row.exitRecordedAt ? (
                          <span className="text-amber-600 font-medium">Pending return</span>
                        ) : (
                          <span className="text-slate-400 italic">—</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-center">
                        {getStatusBadge(row.movementStatus)}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={ArrowRight}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/parent/verification-requests/${row.id}`);
                          }}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards View */}
          <div className="lg:hidden space-y-3">
            {records.map((row) => (
              <div
                key={row.id}
                onClick={() => navigate(`/parent/verification-requests/${row.id}`)}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card space-y-3 cursor-pointer hover:border-slate-300 transition-all"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-mono text-xs font-bold text-blue-600">{row.id}</span>
                  {getStatusBadge(row.movementStatus)}
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900">{row.leaveType}</h4>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {row.destination}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Actual Exit</span>
                    <span className="font-semibold text-slate-800">
                      {row.exitRecordedAt ? formatDateTime(row.exitRecordedAt) : 'Not Exited'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Actual Return</span>
                    <span className="font-semibold text-slate-800">
                      {row.returnRecordedAt ? formatDateTime(row.returnRecordedAt) : 'Pending Return'}
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1">
                  <span>
                    Expected: {formatDate(row.endDate)} • {row.expectedReturnTime || '20:00'}
                  </span>
                  <span className="text-blue-600 font-semibold flex items-center gap-0.5">
                    <span>Details</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
