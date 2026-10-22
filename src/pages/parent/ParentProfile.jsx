import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { parentApi } from '../../services/api/parentApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/common/Button';
import {
  Phone,
  Mail,
  MapPin,
  Briefcase,
  ShieldCheck,
  LogOut,
  RotateCcw,
} from 'lucide-react';

export const ParentProfile = () => {
  const { user, logout, resetAllData } = useAuth();
  const navigate = useNavigate();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const list = await parentApi.getLinkedStudents(user?.id);
        setStudents(list);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="Parent / Guardian Profile"
        subtitle="Manage your guardian credentials, registered contact channels, and linked wards"
      />

      {/* Main Profile Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card overflow-hidden">
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 p-8 text-white flex flex-col sm:flex-row items-center gap-6">
          <div className="w-20 h-20 rounded-3xl bg-white/10 border-2 border-white/20 backdrop-blur-md flex items-center justify-center text-3xl font-display font-bold shadow-lg shrink-0 overflow-hidden">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user?.name?.[0] || 'P'
            )}
          </div>
          <div className="text-center sm:text-left flex-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30 mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              Verified Guardian Account
            </div>
            <h2 className="text-2xl font-bold font-display text-white truncate">{user?.name}</h2>
            <p className="text-xs text-blue-200 mt-0.5">
              Role: <strong>Parent / Guardian</strong> • Relationship: <strong>{user?.relationship || 'Father'}</strong>
            </p>
          </div>
        </div>

        {/* Details Grid */}
        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Contact Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
              Registered Contact Records
            </h3>
            <div className="flex items-center gap-3 text-xs">
              <Phone className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <span className="text-slate-400 block font-medium">Guardian Mobile (OTP Channel)</span>
                <span className="font-bold text-slate-800 text-sm">+91 {user?.mobile}</span>
                <span className="text-[10px] text-slate-400 block">Masked format: {user?.maskedContact || '******5678'}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <Mail className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <span className="text-slate-400 block font-medium">Email Address</span>
                <span className="font-semibold text-slate-800">{user?.email || 'suresh.sharma@parent.college.edu'}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <Briefcase className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <span className="text-slate-400 block font-medium">Occupation</span>
                <span className="font-semibold text-slate-800">{user?.occupation || 'Senior Administrative Officer'}</span>
              </div>
            </div>

            <div className="flex items-start gap-3 text-xs">
              <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-400 block font-medium">Residential Address</span>
                <span className="font-semibold text-slate-800">
                  {user?.address || '42, Civil Lines, Jaipur, Rajasthan - 302006'}
                </span>
              </div>
            </div>
          </div>

          {/* Linked Wards Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2 flex items-center justify-between">
              <span>Linked Wards ({students.length})</span>
              <span className="text-[10px] text-emerald-600 font-semibold normal-case">
                Multi-Ward Capable Model
              </span>
            </h3>

            {loading ? (
              <div className="py-4 text-center text-xs text-slate-400">Loading student records...</div>
            ) : students.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">No wards linked to this account.</div>
            ) : (
              <div className="space-y-3">
                {students.map((student) => (
                  <div
                    key={student.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 hover:bg-slate-100/70 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-slate-800 text-white flex items-center justify-center font-bold text-xs overflow-hidden shrink-0">
                          {student.avatar ? (
                            <img src={student.avatar} alt={student.name} className="w-full h-full object-cover" />
                          ) : (
                            student.name[0]
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900 leading-tight">{student.name}</p>
                          <p className="text-[11px] font-mono text-blue-600">{student.studentId}</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                        {user?.relationship || 'Ward'}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-600 grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/60">
                      <div>
                        <span className="text-slate-400 block text-[10px]">Hostel</span>
                        <span className="font-semibold text-slate-800">{student.hostel} ({student.room})</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Academic Branch</span>
                        <span className="font-semibold text-slate-800">{student.branch}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Security & Regulatory Notice */}
        <div className="px-8 pb-8">
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 space-y-1">
            <h5 className="font-bold flex items-center gap-1.5 text-amber-950">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              Institutional Security & Privacy Notice
            </h5>
            <p className="text-amber-800 text-[11px] leading-relaxed">
              This system strictly limits guardian record inspection to authorized wards. In a live production
              deployment, OTP delivery occurs via telecom SMS gateways, and relationship ownership validation
              must be enforced on the backend API server.
            </p>
          </div>

          {/* Account Actions Bar */}
          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={resetAllData}
              className="text-xs text-slate-500 hover:text-amber-600 flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Demo State to Defaults</span>
            </button>

            <Button
              variant="danger"
              icon={LogOut}
              size="sm"
              onClick={handleSignOut}
            >
              Sign Out from Portal
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
