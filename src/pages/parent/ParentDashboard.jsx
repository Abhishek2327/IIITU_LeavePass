import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { realParentApi as parentApi } from '../../services/api/realParentApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { DashboardCard } from '../../components/common/DashboardCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { StudentProfileCard } from '../../components/parent/StudentProfileCard';
import { ParentOtpVerificationModal } from '../../components/parent/ParentOtpVerificationModal';
import { formatDate } from '../../utils/helpers';
import {
  FileText,
  Clock,
  ArrowRightLeft,
  CheckCircle,
  ShieldAlert,
  ShieldCheck,
  Calendar,
  MapPin,
  ArrowRight,
  Sparkles,
  Info,
} from 'lucide-react';

export const ParentDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useNotification();

  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [selectedVerifyApp, setSelectedVerifyApp] = useState(null);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);

  const loadData = useCallback(() => {
    let ignore = false;
    parentApi.getDashboardSummary()
      .then((data) => {
        if (!ignore) setDashboardData(data);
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
  }, [user?.id]);

  useEffect(() => {
    const cleanup = loadData();
    window.addEventListener('lam_storage_change', loadData);
    return () => {
      cleanup?.();
      window.removeEventListener('lam_storage_change', loadData);
    };
  }, [loadData]);

  const handleOpenVerify = (app) => {
    setSelectedVerifyApp(app);
    setIsVerifyModalOpen(true);
  };

  const handleVerificationResponse = async ({ decision, remarks, otp, otpVerified }) => {
    if (!selectedVerifyApp) return;
    try {
      const updated = await parentApi.respondToRequest({
        applicationId: selectedVerifyApp.id,
        decision,
        remarks,
        otp,
        otpVerified,
      });

      const displayId = updated?.applicationId || updated?.id || selectedVerifyApp.applicationId || selectedVerifyApp.id;
      showToast({
        type: decision === 'approve' ? 'success' : 'warning',
        title: decision === 'approve' ? 'Consent Approved' : 'Request Rejected',
        message:
          decision === 'approve'
            ? `Leave application ${displayId} was verified via OTP and forwarded to Hostel Warden.`
            : `Leave application ${displayId} was marked as Rejected.`,
      });

      await loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action Failed',
        message: err.message,
      });
      throw err;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const { stats, primaryStudent, parent, pendingRequests, recentMovements } = dashboardData || {
    stats: { total: 0, pendingParent: 0, currentlyOutside: 0, completed: 0 },
    pendingRequests: [],
    recentMovements: [],
  };

  return (
    <div className="space-y-6">
      {/* Top Page Header */}
      <PageHeader
        title="Parent Portal"
        subtitle="Stay informed about your child's leave requests and campus movements."
        actions={
          <Button
            variant="outline"
            icon={Calendar}
            onClick={() => navigate('/parent/movement-history')}
            className="shadow-sm"
          >
            Movement History
          </Button>
        }
      />

      {/* Linked Student Profile Card */}
      <StudentProfileCard
        student={primaryStudent}
        parentRelationship={parent?.relationship || 'Father'}
      />

      {/* Prominent Action Banner for Pending Verification */}
      {pendingRequests.length > 0 ? (
              <div className="space-y-4">
                {pendingRequests.map((req) => (
            <div key={req.id} className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 rounded-3xl p-6 text-white shadow-xl shadow-orange-500/10 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-amber-400/50">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/20 backdrop-blur-md border border-white/30 text-white">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>ACTION REQUIRED BY PARENT</span>
                </div>
                <h3 className="text-xl font-bold font-display text-white">
                  Verify Consent for {req.studentName || primaryStudent?.name}
                </h3>
                <p className="text-xs text-amber-50 max-w-xl leading-relaxed">
                  {req.studentName || primaryStudent?.name} has submitted a leave application to{' '}
                  <strong>{req.destination}</strong> ({req.leaveType}).
                  Warden approval cannot proceed until you verify via 6-digit OTP.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="outline"
                  className="bg-white text-orange-900 border-white hover:bg-orange-50 font-bold shadow-md"
                  icon={ShieldCheck}
                  onClick={() => handleOpenVerify(req)}
                >
                  Verify & Respond Now
                </Button>
                <Button
                  variant="outline"
                  className="bg-white/10 text-white border-white/30 hover:bg-white/20 text-xs"
                  onClick={() => navigate('/parent/verification-requests')}
                >
                  View All Requests
                </Button>
              </div>
            </div>
          ))}
            </div>
          ) : (
            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 flex items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-emerald-950">No Pending Verifications</p>
                  <p className="text-emerald-700 mt-0.5">
                    All leave requests for {primaryStudent?.name || 'your ward'} have been reviewed.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="text-emerald-800 border-emerald-300 hover:bg-emerald-100/60 shrink-0"
                onClick={() => navigate('/parent/verification-requests')}
              >
                Review History
              </Button>
            </div>
            )}

            {/* 4 Dashboard Statistics Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <DashboardCard
                title="Total Leave Applications"
                value={stats.total}
                subtitle="All-time student records"
                icon={FileText}
                color="blue"
                onClick={() => navigate('/parent/verification-requests')}
              />
              <DashboardCard
                title="Pending Parent Verification"
                value={stats.pendingParent}
                subtitle={stats.pendingParent > 0 ? 'Requires your OTP action' : 'No action needed'}
                icon={Clock}
                color={stats.pendingParent > 0 ? 'amber' : 'slate'}
                onClick={() => navigate('/parent/verification-requests?status=Pending Action')}
              />
              <DashboardCard
                title="Currently Outside Campus"
                value={stats.currentlyOutside}
                subtitle="Active gate exit scans"
                icon={ArrowRightLeft}
                color={stats.currentlyOutside > 0 ? 'indigo' : 'slate'}
                onClick={() => navigate('/parent/active-leaves')}
              />
              <DashboardCard
                title="Completed Leaves"
                value={stats.completed}
                subtitle="Safely returned to hostel"
                icon={CheckCircle}
                color="emerald"
                onClick={() => navigate('/parent/movement-history?status=Completed')}
              />
            </div>

            {/* Recent Leave Requests & Movement Table */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 Cols: Recent Applications */}
              <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 shadow-card p-6">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 font-display">
                      Leave Verification Queue
                    </h3>
                    <p className="text-xs text-slate-500">
                      Track parent consent, warden endorsement, and administrative decisions
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={ArrowRight}
                    onClick={() => navigate('/parent/verification-requests')}
                  >
                    View All
                  </Button>
                </div>

                {recentMovements.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No leave applications recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {recentMovements.map((app) => (
                      <div
                        key={app.id}
                        onClick={() => navigate(`/parent/verification-requests/${app.id}`)}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 p-2 rounded-xl cursor-pointer transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-blue-600">{app.id}</span>
                            <span className="text-sm font-semibold text-slate-900">{app.leaveType}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {app.destination}
                            </span>
                            <span>•</span>
                            <span>
                              {formatDate(app.startDate)} to {formatDate(app.endDate)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <StatusBadge status={app.status} />
                          <ArrowRight className="w-4 h-4 text-slate-400 hidden sm:block" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) }
              </div>

              {/* Right 1 Col: Parent Quick Guide & Safety Assurance */}
              <div className="space-y-4">
                <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
                    <Sparkles className="w-4 h-4" />
                    <span>Campus Safety Protocol</span>
                  </div>
                  <h4 className="text-base font-bold text-white font-display">
                    Multi-Tier Leave Verification
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Every leave request by {primaryStudent?.name} requires parent consent, hostel warden
                    review, and Chief Warden authorization before a digital gate pass is issued.
                  </p>

                  <div className="pt-2 border-t border-slate-800 space-y-2 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>SMS OTP for guardian consent</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                      <span>Security gate QR check on exit/return</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                      <span>Real-time curfew & return monitoring</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 text-xs text-slate-600 shadow-card flex items-start gap-3">
                  <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <p>
                    <strong>Data Privacy Notice:</strong> This portal displays records exclusively for
                    wards linked to your guardian account. For questions regarding hostel policy, contact
                    the resident warden.
                  </p>
                </div>
              </div>
            </div>

            {/* OTP Verification Modal */}
            {selectedVerifyApp && (
              <ParentOtpVerificationModal
                isOpen={isVerifyModalOpen}
                onClose={() => setIsVerifyModalOpen(false)}
                application={selectedVerifyApp}
                parent={parent}
                onVerifyAndRespond={handleVerificationResponse}
              />
            ) }
          </div>
          );
};
