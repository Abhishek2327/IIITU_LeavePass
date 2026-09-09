import React from 'react';
import { formatDate, formatDateTime } from '../../utils/helpers';
import { StatusBadge } from '../common/StatusBadge';
import { Button } from '../common/Button';
import { ShieldCheck, Printer, Download, Clock, MapPin, Building2, Calendar, AlertCircle } from 'lucide-react';

export const LeavePass = ({ application }) => {
  if (!application) return null;

  const handlePrint = () => {
    window.print();
  };

  const token = application.leaveToken || 'LP-PENDING';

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
          {/* Subtle geometric circles */}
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
              IIITU VERIFIED
            </span>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-blue-200">
            <span>Pass ID: <strong className="text-white font-mono">{application.id}</strong></span>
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

        {/* QR Code & Token Security Section */}
        <div className="p-6 bg-white flex flex-col items-center text-center">
          {/* High-Resolution Aesthetic SVG QR Code */}
          <div className="p-4 bg-white border-2 border-slate-900/10 rounded-2xl shadow-inner mb-3">
            <svg
              className="w-40 h-40"
              viewBox="0 0 160 160"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* QR Corner Alignment Boxes */}
              <rect x="10" y="10" width="40" height="40" rx="6" fill="#0F172A" />
              <rect x="18" y="18" width="24" height="24" rx="3" fill="white" />
              <rect x="24" y="24" width="12" height="12" rx="2" fill="#2563EB" />

              <rect x="110" y="10" width="40" height="40" rx="6" fill="#0F172A" />
              <rect x="118" y="18" width="24" height="24" rx="3" fill="white" />
              <rect x="124" y="24" width="12" height="12" rx="2" fill="#2563EB" />

              <rect x="10" y="110" width="40" height="40" rx="6" fill="#0F172A" />
              <rect x="18" y="118" width="24" height="24" rx="3" fill="white" />
              <rect x="24" y="124" width="12" height="12" rx="2" fill="#2563EB" />

              {/* Data Matrix Bits */}
              <rect x="60" y="15" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="75" y="15" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="90" y="15" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="60" y="30" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="80" y="30" width="18" height="8" rx="1.5" fill="#0F172A" />
              <rect x="60" y="45" width="20" height="8" rx="1.5" fill="#0F172A" />
              <rect x="90" y="45" width="8" height="8" rx="1.5" fill="#0F172A" />

              <rect x="15" y="60" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="30" y="60" width="18" height="8" rx="1.5" fill="#0F172A" />
              <rect x="60" y="60" width="12" height="12" rx="2" fill="#2563EB" />
              <rect x="80" y="60" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="100" y="60" width="20" height="8" rx="1.5" fill="#0F172A" />
              <rect x="130" y="60" width="15" height="8" rx="1.5" fill="#0F172A" />

              <rect x="15" y="75" width="15" height="8" rx="1.5" fill="#0F172A" />
              <rect x="40" y="75" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="75" y="75" width="18" height="8" rx="1.5" fill="#0F172A" />
              <rect x="105" y="75" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="125" y="75" width="20" height="8" rx="1.5" fill="#0F172A" />

              <rect x="15" y="90" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="30" y="90" width="10" height="8" rx="1.5" fill="#0F172A" />
              <rect x="50" y="90" width="25" height="8" rx="1.5" fill="#0F172A" />
              <rect x="85" y="90" width="12" height="8" rx="1.5" fill="#0F172A" />
              <rect x="115" y="90" width="30" height="8" rx="1.5" fill="#0F172A" />

              <rect x="60" y="110" width="15" height="8" rx="1.5" fill="#0F172A" />
              <rect x="85" y="110" width="10" height="8" rx="1.5" fill="#0F172A" />
              <rect x="110" y="110" width="15" height="8" rx="1.5" fill="#0F172A" />
              <rect x="135" y="110" width="12" height="8" rx="1.5" fill="#0F172A" />

              <rect x="60" y="125" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="78" y="125" width="18" height="8" rx="1.5" fill="#0F172A" />
              <rect x="105" y="125" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="120" y="125" width="25" height="8" rx="1.5" fill="#0F172A" />

              <rect x="60" y="140" width="22" height="8" rx="1.5" fill="#0F172A" />
              <rect x="90" y="140" width="15" height="8" rx="1.5" fill="#0F172A" />
              <rect x="115" y="140" width="8" height="8" rx="1.5" fill="#0F172A" />
              <rect x="130" y="140" width="15" height="8" rx="1.5" fill="#0F172A" />
            </svg>
          </div>

          {/* Token Display */}
          <div className="flex flex-col items-center">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Security Token
            </span>
            <div className="mt-1 px-4 py-1.5 rounded-xl bg-slate-900 text-white font-mono text-base font-bold tracking-widest shadow-sm">
              {token}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Token expires: {formatDate(application.tokenExpiresAt || '2026-09-30')}
            </p>
          </div>

          <div className="mt-4 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 w-full flex items-center justify-center gap-2">
            <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Show this pass to the Security Guard at the gate.</span>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-100 p-4 text-center border-t border-slate-200 text-[11px] text-slate-500">
          Valid only with valid College Photo ID Card • Tampering is punishable
        </div>
      </div>
    </div>
  );
};
