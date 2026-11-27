import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { realParentApi as parentApi } from '../../services/api/realParentApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { EmptyState } from '../../components/common/EmptyState';
import { Button } from '../../components/common/Button';
import { formatDate, formatDateTime } from '../../utils/helpers';
import {
  DoorOpen,
  Clock,
  AlertTriangle,
  MapPin,
  ShieldCheck,
  ArrowRight,
  QrCode,
} from 'lucide-react';

export const ParentActiveLeaves = () => {
  const navigate = useNavigate();

  const [activeLeaves, setActiveLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadActiveLeaves = useCallback(() => {
    let ignore = false;
    setError(null);
    parentApi.getActiveLeaves()
      .then((data) => {
        if (!ignore) setActiveLeaves(data);
      })
      .catch((err) => {
        if (!ignore) {
          console.error(err);
          setError(err.message || 'Failed to load active leaves.');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    const cleanup = loadActiveLeaves();
    window.addEventListener('lam_storage_change', loadActiveLeaves);
    return () => {
      cleanup?.();
      window.removeEventListener('lam_storage_change', loadActiveLeaves);
    };
  }, [loadActiveLeaves]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Active Leaves Outside Campus"
        subtitle="Live tracking of students who have checked out through security gates and not yet checked back in"
        badge={
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300 ring-2 ring-amber-400/20 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            {activeLeaves.length} Student{activeLeaves.length === 1 ? '' : 's'} Outside
          </span>
        }
      />

      {/* Information Banner clarifying Active Leave definition */}
      <div className="bg-blue-50/80 border border-blue-200 rounded-3xl p-5 text-xs text-blue-900 flex items-start gap-3.5 shadow-sm">
        <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-sm">Understanding Active Leaves:</p>
          <p className="text-blue-800 leading-relaxed">
            An <strong>Active Leave</strong> indicates that the student's leave pass was verified and
            an official physical exit scan was recorded at Saloh Campus Gate #1. A merely approved
            leave pass whose holder has not yet departed the campus gate will not appear here.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between gap-4 text-sm">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={loadActiveLeaves}>
            Retry
          </Button>
        </div>
      ) : activeLeaves.length === 0 ? (
        <EmptyState
          icon={DoorOpen}
          title="No students currently outside campus"
          description="Your linked student is currently within the campus residency or has completed their previous leaves."
          actionLabel="View Movement History"
          onAction={() => navigate('/parent/movement-history')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {activeLeaves.map((app) => (
            <div
              key={app.id}
              className={`bg-white rounded-3xl border p-6 shadow-card hover:shadow-card-hover transition-all space-y-5 relative overflow-hidden ${
                app.isOverdue
                  ? 'border-rose-300 ring-2 ring-rose-400/20'
                  : 'border-slate-200/90'
              }`}
            >
              {/* Status Header */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      {app.id}
                    </span>
                    <span className="text-sm font-bold text-slate-900 font-display">
                      {app.leaveType}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">{app.studentName}</h3>
                  <p className="text-xs text-slate-500 font-mono">Roll: {app.studentId}</p>
                </div>

                <div>
                  {app.isOverdue ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-300 shadow-sm animate-pulse">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                      {app.remainingText}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-sm">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                      {app.remainingText}
                    </span>
                  )}
                </div>
              </div>

              {/* Movement Key Metrics */}
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Destination</span>
                  <span className="font-bold text-slate-900 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {app.destination}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">
                      Actual Gate Exit Time
                    </span>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {app.exitRecordedAt ? formatDateTime(app.exitRecordedAt) : 'Pending Scan'}
                    </p>
                    {app.exitGate && (
                      <span className="text-[10px] text-slate-500 block">{app.exitGate}</span>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">
                      Expected Return Deadline
                    </span>
                    <p className="font-bold text-slate-800 mt-0.5">
                      {formatDate(app.endDate)} • {app.expectedReturnTime || '20:00'}
                    </p>
                    <span className="text-[10px] text-slate-500 block">Hostel Curfew: 9:00 PM</span>
                  </div>
                </div>

                {app.leaveToken && (
                  <div className="p-3 rounded-2xl bg-blue-50/60 border border-blue-200/80 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-blue-600" />
                      <span className="text-slate-600">Active Gate Pass Token:</span>
                    </div>
                    <span className="font-mono font-bold text-blue-700">{app.leaveToken}</span>
                  </div>
                )}
              </div>

              {/* Actions Footer */}
              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Security Gate Monitored
                </span>

                <Button
                  size="sm"
                  variant="outline"
                  icon={ArrowRight}
                  onClick={() => navigate(`/parent/verification-requests/${app.id}`)}
                >
                  View Full Request
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
