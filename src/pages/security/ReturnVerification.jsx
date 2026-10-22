import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLeaves } from '../../context/LeaveContext';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/common/Button';
import { FormInput } from '../../components/forms/FormInput';
import { Textarea } from '../../components/forms/Textarea';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import {
  CalendarCheck,
  Search,
  CheckCircle2,
  Building2,
} from 'lucide-react';

export const ReturnVerification = () => {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const { applications, recordReturn } = useLeaves();
  const { user } = useAuth();

  const [tokenSearch, setTokenSearch] = useState(initialToken);
  const [selectedApp, setSelectedApp] = useState(null);
  const [lastMatchedToken, setLastMatchedToken] = useState('');
  const [remarks, setRemarks] = useState('Returned on schedule. Checked into hostel premises.');
  const [loading, setLoading] = useState(false);
  const [completedSuccess, setCompletedSuccess] = useState(false);

  // Filter students who are outside (Exit Recorded)
  const outsideList = applications.filter((a) => a.status === LEAVE_STATUSES.EXIT_RECORDED);

  if (initialToken && lastMatchedToken !== initialToken && applications.length > 0) {
    const match = applications.find(
      (a) =>
        a.leaveToken?.toUpperCase() === initialToken.toUpperCase() ||
        a.id?.toUpperCase() === initialToken.toUpperCase()
    );
    if (match) {
      setLastMatchedToken(initialToken);
      setSelectedApp(match);
    }
  }

  const handleSearch = (e) => {
    e.preventDefault();
    const query = tokenSearch.trim().toUpperCase();
    const match = applications.find(
      (a) => a.leaveToken?.toUpperCase() === query || a.studentId?.toUpperCase() === query
    );
    setSelectedApp(match || null);
    setCompletedSuccess(false);
  };

  const handleRecordReturn = async () => {
    if (!selectedApp) return;
    setLoading(true);
    try {
      await recordReturn(selectedApp.id, {
        gate: user?.assignedGate || 'Gate #1 (Main)',
        guardName: user?.name || 'Vikram Singh',
        remarks,
      });
      setCompletedSuccess(true);
      setSelectedApp((prev) => ({
        ...prev,
        status: LEAVE_STATUSES.COMPLETED,
        returnRecordedAt: new Date().toISOString(),
      }));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="Student Return Verification Desk"
        subtitle="Verify arrival of returning students and complete hostel leave cycle"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Search or Quick Select from Outside Roster */}
        <div className="lg:col-span-7 space-y-6">
          {/* Token Search Bar */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-card">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Search by Token or Student ID
            </h3>
            <form onSubmit={handleSearch} className="flex gap-2">
              <FormInput
                name="token"
                placeholder="Enter token (e.g. LP-2026-6419) or Roll No"
                value={tokenSearch}
                onChange={(e) => setTokenSearch(e.target.value)}
                className="flex-1 font-mono uppercase"
              />
              <Button type="submit" variant="primary" icon={Search}>
                Find
              </Button>
            </form>
          </div>

          {/* Quick List: Students Currently Outside */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-card">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-sm font-bold text-slate-900">
                Awaiting Check-in ({outsideList.length})
              </h3>
              <span className="text-xs text-slate-500">Currently off campus</span>
            </div>

            {outsideList.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                All authorized students have returned to hostel.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {outsideList.map((app) => (
                  <div
                    key={app.id}
                    onClick={() => {
                      setSelectedApp(app);
                      setTokenSearch(app.leaveToken);
                      setCompletedSuccess(false);
                    }}
                    className={`p-3 rounded-2xl cursor-pointer transition-all flex items-center justify-between gap-3 ${
                      selectedApp?.id === app.id
                        ? 'bg-blue-50 border border-blue-200'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{app.studentName}</span>
                        <span className="font-mono text-xs text-blue-600 font-semibold">
                          {app.leaveToken}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Exited: {formatDateTime(app.exitRecordedAt)} • Due:{' '}
                        {formatDate(app.endDate)} {app.expectedReturnTime}
                      </p>
                    </div>

                    <Button size="sm" variant="outline">
                      Select
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Verification & Action Card */}
        <div className="lg:col-span-5">
          {selectedApp ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Check-in Details
                </span>
                <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                  {selectedApp.leaveToken}
                </span>
              </div>

              {/* Student Header */}
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedApp.studentName}</h3>
                <p className="text-xs font-mono text-blue-600 font-semibold">{selectedApp.studentId}</p>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  {selectedApp.hostel} • Room {selectedApp.room}
                </p>
              </div>

              {/* Exit & Return Timestamps */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Exit Departure:</span>
                  <strong className="text-slate-800 font-mono">
                    {formatDateTime(selectedApp.exitRecordedAt) || 'Not recorded'}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Scheduled Return:</span>
                  <strong className="text-slate-800">
                    {formatDate(selectedApp.endDate)} ({selectedApp.expectedReturnTime || 'Curfew'})
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Status:</span>
                  <strong className="text-blue-700 font-bold">{selectedApp.status}</strong>
                </div>
              </div>

              {/* Action */}
              {selectedApp.status === LEAVE_STATUSES.EXIT_RECORDED && !completedSuccess && (
                <div className="space-y-4">
                  <Textarea
                    label="Gate Check-In Remarks"
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />

                  <Button
                    variant="primary"
                    className="w-full py-3 text-base shadow-lg shadow-blue-500/20 bg-emerald-600 hover:bg-emerald-700"
                    icon={CalendarCheck}
                    loading={loading}
                    onClick={handleRecordReturn}
                  >
                    Record Return & Complete Leave
                  </Button>
                </div>
              )}

              {completedSuccess && (
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <h4 className="text-sm font-bold text-emerald-900">Return Verified</h4>
                  <p className="text-xs text-emerald-700">
                    Student checked into campus safely. Application marked as <strong>Completed</strong>!
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-8 text-center h-full flex flex-col items-center justify-center min-h-[300px]">
              <CalendarCheck className="w-10 h-10 text-slate-300 mb-3" />
              <h4 className="text-sm font-bold text-slate-700">No Student Selected</h4>
              <p className="text-xs text-slate-400 max-w-xs mt-1">
                Select a student from the awaiting list on the left or enter a leave token to process gate arrival.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
