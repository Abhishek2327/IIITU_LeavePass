import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { leaveApi } from '../../services/api/leaveApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { LeaveTimeline } from '../../components/leave/LeaveTimeline';
import { LeavePass } from '../../components/leave/LeavePass';
import { formatDate, formatDateTime } from '../../utils/helpers';
import {
  ArrowLeft,
  MapPin,
  Building2,
  Phone,
  User,
  ShieldCheck,
  QrCode,
} from 'lucide-react';

export const ApplicationDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState('timeline'); // 'timeline' | 'pass'

  useEffect(() => {
    let ignore = false;
    leaveApi.getApplicationById(id)
      .then((app) => {
        if (!ignore) {
          setApplication(app);
          if (['Approved', 'Exit Recorded'].includes(app?.status) || app?.leaveToken) {
            setActiveView('pass');
          }
        }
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
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!application) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center max-w-md mx-auto border border-slate-200">
        <h3 className="text-lg font-bold text-slate-800">Application Not Found</h3>
        <p className="text-sm text-slate-500 mt-1 mb-4">No record exists with ID {id}.</p>
        <Button onClick={() => navigate('/student/applications')} icon={ArrowLeft}>
          Back to Applications
        </Button>
      </div>
    );
  }

  const hasPass =
    ['Approved', 'Exit Recorded', 'Returned', 'Completed'].includes(application.status) ||
    !!application.leaveToken;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Back Button & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to list
        </button>

        {hasPass && (
          <div className="flex p-1 bg-slate-100 rounded-xl">
            <button
              onClick={() => setActiveView('timeline')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeView === 'timeline' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Approval Timeline
            </button>
            <button
              onClick={() => setActiveView('pass')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                activeView === 'pass' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              Digital Leave Pass
            </button>
          </div>
        )}
      </div>

      <PageHeader
        title={`Application #${application.id}`}
        subtitle={`Submitted on ${formatDateTime(application.submittedAt)}`}
        badge={<StatusBadge status={application.status} size="lg" />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Application Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Main Info Card */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
            <h3 className="text-base font-bold text-slate-900 font-display mb-4 pb-3 border-b border-slate-100">
              Leave & Travel Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-3.5 bg-slate-50 rounded-2xl">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Category
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block">
                  {application.leaveType}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Destination
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  {application.destination}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Departure Time
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block">
                  {formatDate(application.startDate)} • {application.startTime || '08:00 AM'}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Expected Return
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block">
                  {formatDate(application.endDate)} • {application.expectedReturnTime || '08:00 PM'}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Reason for Leave
              </span>
              <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-2xl leading-relaxed">
                {application.reason}
              </p>
            </div>
          </div>

          {/* Student & Parent Guardian Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
              <div className="flex items-center gap-2 mb-3">
                <User className="w-4 h-4 text-blue-600" />
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Student Profile
                </h4>
              </div>
              <p className="text-base font-bold text-slate-900">{application.studentName}</p>
              <p className="text-xs font-mono text-blue-600 font-semibold">{application.studentId}</p>
              <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                {application.hostel} • Room {application.room}
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
              <div className="flex items-center gap-2 mb-3">
                <Phone className="w-4 h-4 text-blue-600" />
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Guardian Verification
                </h4>
              </div>
              <p className="text-base font-bold text-slate-900">{application.parentName}</p>
              <p className="text-xs text-slate-600 font-mono mt-1">+91 {application.parentPhone}</p>
              <div className="mt-2 text-xs">
                {application.parentVerifiedAt ? (
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified on {formatDate(application.parentVerifiedAt)}
                  </span>
                ) : (
                  <span className="text-amber-600 font-medium">Pending Warden verification</span>
                )}
              </div>
            </div>
          </div>

          {/* If Timeline View */}
          {activeView === 'timeline' && <LeaveTimeline application={application} />}
        </div>

        {/* Right 1 Column: Either LeavePass (if approved) or Timeline summary */}
        <div className="space-y-6">
          {hasPass && activeView === 'pass' ? (
            <LeavePass application={application} />
          ) : (
            <div className="space-y-6">
              {hasPass && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 text-center">
                  <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                  <h4 className="text-sm font-bold text-emerald-900">Pass Issued & Ready</h4>
                  <p className="text-xs text-emerald-700 mt-1 mb-3">
                    Digital QR Pass issued and ready for gate scan.
                  </p>
                  <Button
                    size="sm"
                    variant="success"
                    icon={QrCode}
                    onClick={() => setActiveView('pass')}
                    className="w-full"
                  >
                    Open Digital QR Pass
                  </Button>
                </div>
              )}
              <LeaveTimeline application={application} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
