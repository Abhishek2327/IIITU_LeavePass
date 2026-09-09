import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { User, Phone, Mail, Building2, GraduationCap, ShieldCheck } from 'lucide-react';

export const StudentProfile = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="Student Profile"
        subtitle="Hostel residency details, contact info, and emergency records"
      />

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card overflow-hidden">
        {/* Profile Header banner */}
        <div className="bg-gradient-to-r from-blue-900 to-indigo-900 p-8 text-white flex flex-col sm:flex-row items-center gap-6">
          <div className="w-20 h-20 rounded-3xl bg-white/10 border-2 border-white/20 backdrop-blur-md flex items-center justify-center text-3xl font-display font-bold shadow-lg shrink-0 overflow-hidden">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user?.name?.[0]
            )}
          </div>
          <div className="text-center sm:text-left">
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-200 border border-blue-400/30 mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
              Verified Resident Student
            </div>
            <h2 className="text-2xl font-bold font-display text-white">{user?.name}</h2>
            <p className="text-sm text-blue-200 font-mono">Roll: {user?.studentId}</p>
          </div>
        </div>

        {/* Details Grid */}
        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
              Academic & Hostel Allocation
            </h3>
            <div className="flex items-center gap-3 text-sm">
              <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-400 block">Hostel & Room</span>
                <span className="font-semibold text-slate-800">{user?.hostel} (Room {user?.room})</span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <GraduationCap className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-400 block">Branch & Year</span>
                <span className="font-semibold text-slate-800">{user?.branch || 'Computer Science'} ({user?.year || '3rd Year'})</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
              Contact & Emergency Records
            </h3>
            <div className="flex items-center gap-3 text-sm">
              <Mail className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-400 block">Email Address</span>
                <span className="font-semibold text-slate-800">{user?.email}</span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Phone className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-400 block">Student Mobile</span>
                <span className="font-semibold text-slate-800">+91 {user?.mobile}</span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-400 block">Parent / Guardian Phone</span>
                <span className="font-semibold text-slate-800">{user?.parentName} (+91 {user?.parentPhone})</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
