import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { Button } from '../common/Button';
import { useAuth } from '../../context/AuthContext';
import { useQrPass } from '../../hooks/useQrPass';
import {
  ShieldCheck,
  Printer,
  MapPin,
  Building2,
  AlertCircle,
  RotateCcw,
  CheckCircle2,
  DoorOpen,
  Lock,
} from 'lucide-react';

export const LeavePass = ({ application }) => {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';
  const passTargetId = application?._id || application?.id;
  const isActivePassStatus = ['Approved', 'Exit Recorded'].includes(application?.status);
  const isJourneyCompleted = ['Returned', 'Completed'].includes(application?.status);

  // Only the authenticated student may retrieve the decrypted QR token
  const fetchEnabled = Boolean(isStudent && passTargetId && isActivePassStatus);
  const { qrToken, expiresAt, loading: qrLoading, error: qrError, isExpired, retry } = useQrPass(
    passTargetId,
    fetchEnabled
  );

  if (!application) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col items-center">
      {/* Action Toolbar */}
      <div className="w-full max-w-md flex items-center justify-between mb-3 no-print">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Official Digital Pass
        </span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" icon={Printer} onClick={handlePrint}>
            Print Pass
          </Button>
        </div>
      </div>

      {/* Printable Boarding-Pass Style Card */}
      <div
        id="printable-pass"
        className="w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-2xl overflow-hidden relative"
      >
        {/* Top Decorative Header */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-800 text-white p-6 relative overflow-hidden">
          <div className="absolute -right-8 -bottom-8 w-32 h-32 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute right-12 -top-8 w-24 h-24 rounded-full bg-white/5 pointer-events-none" />

          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h4 className="text-[11px] font-semibold tracking-wider text-sky-200 uppercase">
                  Indian Institute of Information Technology Una
                </h4>
                <h2 className="text-lg font-extrabold font-display text-white">IIITU DIGITAL LEAVE PASS</h2>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              {application.status}
            </span>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-blue-200">
            <span>Pass ID: <strong className="text-white font-mono">{application.applicationId || application.id}</strong></span>
            <span>Issued: <strong className="text-white">{formatDate(application.headWardenApprovedAt || application.submittedAt)}</strong></span>
          </div>
        </div>

        {/* Student Profile Strip */}
        <div className="p-6 pb-4 bg-slate-50/70 border-b border-slate-100 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-display font-bold text-xl shadow-md shrink-0">
            {application.studentName
              ?.split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-bold text-slate-900 truncate">{application.studentName}</h3>
            <p className="text-xs font-mono text-blue-600 font-semibold">{application.studentId}</p>
            <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 truncate">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>{application.hostel} • Room {application.room}</span>
            </div>
          </div>
        </div>

        {/* Travel Information Grid */}
        <div className="p-6 grid grid-cols-2 gap-4 border-b border-dashed border-slate-200">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Leave Category
            </span>
            <p className="text-sm font-bold text-slate-800 mt-0.5">{application.leaveType}</p>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Destination
            </span>
            <p className="text-sm font-bold text-slate-800 mt-0.5 truncate flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {application.destination}
            </p>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Departure
            </span>
            <p className="text-xs font-semibold text-slate-900 mt-0.5">
              {formatDate(application.startDate)} • {application.startTime || '08:00 AM'}
            </p>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Expected Return
            </span>
            <p className="text-xs font-semibold text-slate-900 mt-0.5">
              {formatDate(application.endDate)} • {application.expectedReturnTime || '08:00 PM'}
            </p>
          </div>
        </div>

        {/* Role-based QR Code & Security Section */}
        <div className="p-6 bg-white flex flex-col items-center text-center">
          {isJourneyCompleted ? (
            <div className="w-full space-y-3">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col items-center gap-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                <h4 className="text-sm font-bold text-emerald-900">Journey Completed</h4>
                <p className="text-xs text-emerald-700">
                  This leave pass has been used for exit and return and is now closed.
                </p>
              </div>
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-3.5 text-xs space-y-2 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <DoorOpen className="w-3.5 h-3.5 text-indigo-600" /> Exit Recorded:
                  </span>
                  <strong className="text-slate-800">
                    {application.exitRecordedAt ? formatDateTime(application.exitRecordedAt) : 'Recorded'}
                    {application.exitGate ? ` (${application.exitGate})` : ''}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <DoorOpen className="w-3.5 h-3.5 text-teal-600" /> Return Recorded:
                  </span>
                  <strong className="text-slate-800">
                    {application.returnRecordedAt ? formatDateTime(application.returnRecordedAt) : 'Recorded'}
                    {application.returnGate ? ` (${application.returnGate})` : ''}
                  </strong>
                </div>
              </div>
            </div>
          ) : !isStudent ? (
            <div className="w-full space-y-3">
              {isActivePassStatus ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col items-center gap-2">
                  <ShieldCheck className="w-8 h-8 text-emerald-600" />
                  <h4 className="text-sm font-bold text-emerald-900">Secure QR Pass Generated</h4>
                  <p className="text-xs text-emerald-700">
                    An encrypted cryptographic QR pass has been issued. Only the authenticated student can view the decrypted QR code.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center gap-2">
                  <Lock className="w-7 h-7 text-slate-400" />
                  <h4 className="text-sm font-bold text-slate-800">Pass Preview Only</h4>
                  <p className="text-xs text-slate-500">
                    A secure QR pass will be generated once Chief Warden final approval is granted.
                  </p>
                </div>
              )}
            </div>
          ) : !isActivePassStatus ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center gap-2 w-full">
              <Lock className="w-7 h-7 text-slate-400" />
              <h4 className="text-sm font-bold text-slate-800">Pass Not Active</h4>
              <p className="text-xs text-slate-500">
                Current status: {application.status}. QR pass is available only after final approval.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 bg-white border-2 border-slate-900/10 rounded-2xl shadow-inner mb-3 min-w-[192px] min-h-[192px] flex items-center justify-center">
                {qrLoading ? (
                  <div className="flex flex-col items-center gap-2 text-xs text-slate-500">
                    <div className="w-7 h-7 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span>Decrypting pass...</span>
                  </div>
                ) : qrToken ? (
                  <QRCodeSVG value={qrToken} size={160} level="M" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-xs text-rose-600 max-w-[160px]">
                    <AlertCircle className="w-6 h-6" />
                    <span>
                      {isExpired
                        ? 'QR pass expired.'
                        : qrError?.message || 'Unable to retrieve secure QR pass.'}
                    </span>
                    <Button size="sm" variant="outline" icon={RotateCcw} onClick={retry}>
                      Retry
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-col items-center w-full">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Security Token
                </span>
                <div className="mt-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white font-mono text-xs font-bold tracking-wider shadow-sm break-all max-w-full">
                  {qrLoading ? 'Loading...' : qrToken || 'UNAVAILABLE'}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Token expires: {formatDate(expiresAt || application.tokenExpiresAt)}
                </p>
              </div>

              <div className="mt-4 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 w-full flex items-center justify-center gap-2">
                <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Show this pass to the Security Guard at the gate.</span>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-100 p-4 text-center border-t border-slate-200 text-[11px] text-slate-500">
          Valid only with valid College Photo ID Card • Tampering is punishable
        </div>
      </div>
    </div>
  );
};
