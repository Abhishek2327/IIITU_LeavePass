import React, { useState } from 'react';
import { BaseModal } from '../modals/BaseModal';
import { Button } from '../common/Button';
import {
  GraduationCap,
  Building2,
  HeartHandshake,
  Phone,
  Mail,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';

export const StudentProfileCard = ({ student, parentRelationship = 'Father' }) => {
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  if (!student) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 text-center text-slate-500">
        No linked student record found for this guardian.
      </div>
    );
  }

  return (
    <>
      <div className="bg-gradient-to-br from-white to-slate-50/80 rounded-3xl border border-slate-200/80 shadow-card hover:shadow-card-hover transition-all p-6 relative overflow-hidden">
        {/* Accent glow corner */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            <div className="relative">
              <div className="w-14 h-14 rounded-2xl bg-slate-900 border-2 border-white shadow-md flex items-center justify-center text-white font-bold text-lg overflow-hidden shrink-0">
                {student.avatar ? (
                  <img
                    src={student.avatar}
                    alt={student.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  student.name?.[0] || 'S'
                )}
              </div>
              <div
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center text-[10px] text-white"
                title="Verified Student"
              >
                ✓
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900 font-display leading-tight">
                  {student.name}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 uppercase">
                  Ward
                </span>
              </div>
              <p className="text-xs font-mono text-blue-600 font-semibold mt-0.5">
                Roll No: {student.studentId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
              <HeartHandshake className="w-3.5 h-3.5 text-amber-600" />
              <span>Relationship: {parentRelationship}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              icon={ExternalLink}
              onClick={() => setIsDetailOpen(true)}
              className="text-xs shrink-0"
            >
              View Details
            </Button>
          </div>
        </div>

        {/* Student Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 text-xs">
          <div className="p-3 rounded-2xl bg-white border border-slate-200/70 shadow-subtle flex items-start gap-2.5">
            <GraduationCap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[11px] text-slate-400 font-medium block">Department & Year</span>
              <p className="font-semibold text-slate-800 truncate">
                {student.branch || 'Computer Science & Engineering'}
              </p>
              <span className="text-[10px] text-slate-500">{student.year || '3rd Year B.Tech'}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-slate-200/70 shadow-subtle flex items-start gap-2.5">
            <Building2 className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[11px] text-slate-400 font-medium block">Hostel Residency</span>
              <p className="font-semibold text-slate-800 truncate">
                {student.hostel || 'Aryabhata Boys Hostel'}
              </p>
              <span className="text-[10px] text-slate-500 font-semibold">Room: {student.room || 'B-204'}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-slate-200/70 shadow-subtle flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[11px] text-slate-400 font-medium block">Campus Safety Status</span>
              <p className="font-semibold text-emerald-700">Enrolled & Active</p>
              <span className="text-[10px] text-slate-500">IIIT Una Saloh Campus</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Full Student Details */}
      <BaseModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title="Student Institutional Record"
        subtitle={`Official records for ${student.name} (${student.studentId})`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-5">
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-r from-blue-900 to-slate-900 text-white">
            <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-2xl font-bold overflow-hidden shrink-0">
              {student.avatar ? (
                <img src={student.avatar} alt={student.name} className="w-full h-full object-cover" />
              ) : (
                student.name?.[0]
              )}
            </div>
            <div>
              <h4 className="text-lg font-bold text-white">{student.name}</h4>
              <p className="text-xs text-blue-200 font-mono">Roll: {student.studentId} • {student.year || '3rd Year'}</p>
              <p className="text-xs text-slate-300 mt-1">{student.branch}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <h5 className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                Hostel Information
              </h5>
              <p className="text-slate-600">
                Hostel: <strong className="text-slate-900">{student.hostel}</strong>
              </p>
              <p className="text-slate-600">
                Room Number: <strong className="text-slate-900">{student.room}</strong>
              </p>
              <p className="text-slate-600">
                Curfew Cutoff: <strong className="text-slate-900">09:00 PM</strong>
              </p>
              <p className="text-slate-600">
                Resident Warden: <strong className="text-slate-900">Rajesh Kumar</strong>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <h5 className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                Registered Contacts
              </h5>
              <p className="text-slate-600 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{student.email}</span>
              </p>
              <p className="text-slate-600 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>+91 {student.mobile}</span>
              </p>
              <p className="text-slate-600">
                Guardian on Record: <strong className="text-slate-900">{student.parentName} ({parentRelationship})</strong>
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            <strong>Data Privacy & Security Note:</strong> This student is explicitly linked to your guardian profile. You only have access to records associated with your linked ward(s).
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="secondary" onClick={() => setIsDetailOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </BaseModal>
    </>
  );
};
