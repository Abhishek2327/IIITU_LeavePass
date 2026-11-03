import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES, ROLE_LABELS } from '../../utils/constants';
import { FormInput } from '../../components/forms/FormInput';
import { Select } from '../../components/forms/Select';
import { Button } from '../../components/common/Button';
import campusBg from '../../assets/iiitu_campus.png';
import {
  QrCode,
  ShieldCheck,
  Smartphone,
  Lock,
  ArrowRight,
  Sparkles,
  KeyRound,
  UserCheck,
  Building,
  GraduationCap,
  MapPin,
} from 'lucide-react';

export const Login = () => {
  const [activeTab, setActiveTab] = useState('student'); // 'student' | 'staff'
  const { loginStudent, loginStaff, quickSwitchRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Student OTP state
  const [mobile, setMobile] = useState('9876543210');
  const [otp, setOtp] = useState('123456');
  const [otpSent, setOtpSent] = useState(false);
  const [studentLoading, setStudentLoading] = useState(false);

  // Staff state
  const [staffRole, setStaffRole] = useState(ROLES.WARDEN);
  const [email, setEmail] = useState('warden.abh@college.edu');
  const [password, setPassword] = useState('DevPass@2026!');
  const [staffLoading, setStaffLoading] = useState(false);

  const from = location.state?.from?.pathname;

  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    setStudentLoading(true);
    try {
      await loginStudent(mobile, otp);
      navigate(from || '/student/dashboard');
    } catch {
      // Toast handled by AuthContext
    } finally {
      setStudentLoading(false);
    }
  };

  const handleStaffSubmit = async (e) => {
    e.preventDefault();
    setStaffLoading(true);
    try {
      const loggedUser = await loginStaff(email, password, staffRole);
      const actualRole = loggedUser?.role || staffRole;
      const destinations = {
        [ROLES.STUDENT]: '/student/dashboard',
        [ROLES.PARENT]: '/parent/dashboard',
        [ROLES.WARDEN]: '/warden/dashboard',
        [ROLES.HEAD_WARDEN]: '/head-warden/dashboard',
        [ROLES.SECURITY]: '/security/dashboard',
        [ROLES.ADMIN]: '/admin/dashboard',
      };
      navigate(from || destinations[actualRole] || '/');
    } catch {
      // Toast handled by AuthContext
    } finally {
      setStaffLoading(false);
    }
  };

  const handleDemoClick = async (role, destination) => {
    try {
      const switched = await quickSwitchRole(role);
      if (switched) {
        navigate(destination);
      }
    } catch {
      // Toast handled by AuthContext
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-x-hidden">
      {/* IIIT Una Campus Background Image with Overlay */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat z-0"
        style={{ backgroundImage: `url(${campusBg})` }}
      >
        {/* Harmonious gradient overlay matching the photo: sky blue top, terracotta/saffron warmth, and deep navy base */}
        <div className="absolute inset-0 bg-gradient-to-b from-sky-950/75 via-slate-900/65 to-slate-950/90 backdrop-blur-[2px]" />
      </div>

      {/* Top University Brand Bar */}
      <header className="relative z-10 w-full px-6 py-4 flex items-center justify-between border-b border-white/10 bg-slate-950/40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-600 via-blue-600 to-sky-500 text-white flex items-center justify-center font-bold text-base shadow-lg shadow-blue-500/30 border border-white/20">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-white tracking-tight font-display flex items-center gap-2">
              <span>IIITU LeavePass</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 border border-orange-400/30 uppercase font-semibold">
                Official
              </span>
            </h2>
            <p className="text-[11px] text-sky-200">
              Indian Institute of Information Technology Una • Himachal Pradesh
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Gate Security Live
          </span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex items-center justify-center py-8 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-lg">
          {/* Glassmorphic Card styled to harmonize with the IIIT Una building aesthetic */}
          <div className="bg-white/95 backdrop-blur-2xl py-8 px-6 sm:px-9 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)] rounded-3xl border border-white/70">
            {/* Header in Card */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200 mb-3">
                <Building className="w-3.5 h-3.5 text-sky-600" />
                <span>Saloh Campus Residency System</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display tracking-tight">
                IIITU LeavePass
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Digital Hostel Leave & Campus Gate Pass Management Portal
              </p>
            </div>

            {/* Portal Switcher Tabs */}
            <div className="flex p-1 bg-slate-100 rounded-2xl mb-6 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setActiveTab('student')}
                className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 ${
                  activeTab === 'student'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>Student Portal</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('staff')}
                className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 ${
                  activeTab === 'staff'
                    ? 'bg-gradient-to-r from-blue-700 to-indigo-700 text-white shadow-md shadow-blue-700/25'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Staff & Admin</span>
              </button>
            </div>

            {/* Student Form (Mobile + OTP) */}
            {activeTab === 'student' && (
              <form onSubmit={handleStudentSubmit} className="space-y-4">
                <div>
                  <FormInput
                    label="Registered Mobile Number"
                    name="mobile"
                    type="tel"
                    required
                    placeholder="Enter 10-digit mobile"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    icon={Smartphone}
                    hint="Default: 9876543210"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">6-Digit SMS OTP</label>
                    <button
                      type="button"
                      onClick={() => setOtpSent(true)}
                      className="text-xs text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                    >
                      {otpSent ? 'Resend Code' : 'Request OTP'}
                    </button>
                  </div>
                  <FormInput
                    name="otp"
                    type="text"
                    required
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    icon={KeyRound}
                    hint="Demo OTP: 123456"
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full py-3 text-sm font-bold shadow-lg shadow-blue-600/25 bg-blue-600 hover:bg-blue-700"
                    loading={studentLoading}
                    icon={ArrowRight}
                  >
                    Verify OTP & Enter Student Portal
                  </Button>
                </div>
              </form>
            )}

            {/* Staff Form (Email/Username + Password) */}
            {activeTab === 'staff' && (
              <form onSubmit={handleStaffSubmit} className="space-y-4">
                <Select
                  label="Select Institutional Role"
                  value={staffRole}
                  onChange={(e) => {
                    setStaffRole(e.target.value);
                    const roleMails = {
                      [ROLES.STUDENT]: 'aarav.sharma@college.edu',
                      [ROLES.PARENT]: 'suresh.sharma@parent.college.edu',
                      [ROLES.WARDEN]: 'warden.abh@college.edu',
                      [ROLES.HEAD_WARDEN]: 'chiefwarden@college.edu',
                      [ROLES.SECURITY]: 'guard.gate1@college.edu',
                      [ROLES.ADMIN]: 'admin@college.edu',
                    };
                    setEmail(roleMails[e.target.value] || 'admin@college.edu');
                  }}
                  options={[
                    { value: ROLES.STUDENT, label: 'Student (Aarav Sharma)' },
                    { value: ROLES.PARENT, label: 'Parent / Guardian (Suresh Sharma)' },
                    { value: ROLES.WARDEN, label: 'Hostel Warden / Attendant' },
                    { value: ROLES.HEAD_WARDEN, label: 'Chief / Head Warden' },
                    { value: ROLES.SECURITY, label: 'Gate Security Guard' },
                    { value: ROLES.ADMIN, label: 'Super Administrator (Dean Office)' },
                  ]}
                />

                <FormInput
                  label="Official Email ID"
                  name="email"
                  type="text"
                  required
                  placeholder="name@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  icon={UserCheck}
                />

                <FormInput
                  label="Password"
                  name="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  icon={Lock}
                  hint="Dev Password: DevPass@2026!"
                />

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full py-3 text-sm font-bold shadow-lg shadow-blue-700/25 bg-blue-700 hover:bg-blue-800"
                    loading={staffLoading}
                    icon={ArrowRight}
                  >
                    Sign In as {ROLE_LABELS[staffRole]?.split(' ')[0]}
                  </Button>
                </div>
              </form>
            )}

            {/* 1-Click Quick Demo Evaluation Bar */}
            <div className="mt-7 pt-5 border-t border-slate-100">
              <div className="flex items-center gap-2 mb-2.5">
                <Sparkles className="w-4 h-4 text-orange-500" />
                <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Instant 1-Click Persona Access
                </p>
              </div>
              <p className="text-[11px] text-slate-500 mb-3">
                Click any role to test its specific features without typing credentials:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleDemoClick(ROLES.STUDENT, '/student/dashboard')}
                  className="p-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-left transition-all flex items-center gap-2"
                >
                  <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">Aarav (Student)</p>
                    <p className="text-[10px] text-blue-700">Apply & get QR pass</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoClick(ROLES.PARENT, '/parent/dashboard')}
                  className="p-2 rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100 text-left transition-all flex items-center gap-2"
                >
                  <div className="w-6 h-6 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
                    <UserCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">Suresh (Parent)</p>
                    <p className="text-[10px] text-teal-800">Verify OTP & tracking</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoClick(ROLES.WARDEN, '/warden/dashboard')}
                  className="p-2 rounded-xl border border-orange-200 bg-orange-50/70 hover:bg-orange-100 text-left transition-all flex items-center gap-2"
                >
                  <div className="w-6 h-6 rounded-lg bg-orange-600 text-white flex items-center justify-center shrink-0">
                    <Building className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">Rajesh (Warden)</p>
                    <p className="text-[10px] text-orange-800">Verify parent & sign</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoClick(ROLES.HEAD_WARDEN, '/head-warden/dashboard')}
                  className="p-2 rounded-xl border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-left transition-all flex items-center gap-2"
                >
                  <div className="w-6 h-6 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">Dr. Sunita (Chief)</p>
                    <p className="text-[10px] text-purple-700">Sanction pass & token</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoClick(ROLES.SECURITY, '/security/dashboard')}
                  className="p-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-left transition-all flex items-center gap-2"
                >
                  <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <QrCode className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">Vikram (Gate #1)</p>
                    <p className="text-[10px] text-emerald-800">Scan QR & check-in</p>
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleDemoClick(ROLES.ADMIN, '/admin/dashboard')}
                className="mt-2 w-full p-2 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-left transition-all flex items-center justify-center gap-2 text-xs font-bold text-slate-800"
              >
                <UserCheck className="w-3.5 h-3.5 text-slate-600" />
                <span>Super Admin Console (Dean Office)</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer bar */}
      <footer className="relative z-10 w-full px-6 py-3 text-center text-xs text-white/70 bg-slate-950/60 backdrop-blur-md border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>© {new Date().getFullYear()} Indian Institute of Information Technology Una. All rights reserved.</span>
        <span className="flex items-center gap-1 text-sky-200">
          <MapPin className="w-3 h-3 text-orange-400" />
          Permanent Campus, Vill. Saloh, Teh. Haroli, Distt. Una, Himachal Pradesh - 177209
        </span>
      </footer>
    </div>
  );
};
