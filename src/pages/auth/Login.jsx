import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES, ROLE_LABELS } from '../../utils/constants';
import { FormInput } from '../../components/forms/FormInput';
import { Select } from '../../components/forms/Select';
import { Button } from '../../components/common/Button';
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
  const [password, setPassword] = useState('password123');
  const [staffLoading, setStaffLoading] = useState(false);

  const from = location.state?.from?.pathname;

  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    setStudentLoading(true);
    try {
      await loginStudent(mobile, otp);
      navigate(from || '/student/dashboard');
    } catch (err) {
      console.error(err);
    } finally {
      setStudentLoading(false);
    }
  };

  const handleStaffSubmit = async (e) => {
    e.preventDefault();
    setStaffLoading(true);
    try {
      await loginStaff(email, password, staffRole);
      const destinations = {
        [ROLES.WARDEN]: '/warden/dashboard',
        [ROLES.HEAD_WARDEN]: '/head-warden/dashboard',
        [ROLES.SECURITY]: '/security/dashboard',
        [ROLES.ADMIN]: '/admin/dashboard',
      };
      navigate(from || destinations[staffRole] || '/');
    } catch (err) {
      console.error(err);
    } finally {
      setStaffLoading(false);
    }
  };

  const handleDemoClick = async (role, destination) => {
    await quickSwitchRole(role);
    navigate(destination);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Top University Brand */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-xl shadow-blue-500/25 mb-4">
          <QrCode className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 font-display tracking-tight">
          LeavePass
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Digital Leave & Gate Pass Management System
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg px-4">
        {/* Main Card */}
        <div className="bg-white py-8 px-6 sm:px-10 shadow-xl shadow-slate-200/60 rounded-3xl border border-slate-200/80">
          {/* Portal Switcher Tabs */}
          <div className="flex p-1 bg-slate-100 rounded-2xl mb-8">
            <button
              type="button"
              onClick={() => setActiveTab('student')}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 ${
                activeTab === 'student'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Student Portal</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 ${
                activeTab === 'staff'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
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
                  placeholder="Enter 10-digit phone"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  icon={Smartphone}
                  hint="Demo default: 9876543210"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">6-Digit SMS OTP</label>
                  <button
                    type="button"
                    onClick={() => setOtpSent(true)}
                    className="text-xs text-blue-600 hover:underline font-medium"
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
                  className="w-full py-3 text-base shadow-lg shadow-blue-600/20"
                  loading={studentLoading}
                  icon={ArrowRight}
                >
                  Verify OTP & Login as Student
                </Button>
              </div>
            </form>
          )}

          {/* Staff Form (Email/Username + Password) */}
          {activeTab === 'staff' && (
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <Select
                label="Select Role"
                value={staffRole}
                onChange={(e) => {
                  setStaffRole(e.target.value);
                  // auto-fill realistic default for convenience
                  const roleMails = {
                    [ROLES.WARDEN]: 'warden.abh@college.edu',
                    [ROLES.HEAD_WARDEN]: 'chiefwarden@college.edu',
                    [ROLES.SECURITY]: 'guard.gate1@college.edu',
                    [ROLES.ADMIN]: 'admin@college.edu',
                  };
                  setEmail(roleMails[e.target.value] || 'admin@college.edu');
                }}
                options={[
                  { value: ROLES.WARDEN, label: 'Hostel Warden / Attendant' },
                  { value: ROLES.HEAD_WARDEN, label: 'Chief / Head Warden' },
                  { value: ROLES.SECURITY, label: 'Gate Security Guard' },
                  { value: ROLES.ADMIN, label: 'Super Administrator' },
                ]}
              />

              <FormInput
                label="Official Email or Username"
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
                hint="Demo: password123"
              />

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full py-3 text-base shadow-lg shadow-blue-600/20"
                  loading={staffLoading}
                  icon={ArrowRight}
                >
                  Sign In as {ROLE_LABELS[staffRole]?.split(' ')[0]}
                </Button>
              </div>
            </form>
          )}

          {/* 1-Click Quick Demo Access Section */}
          <div className="mt-8 pt-6 border-t border-slate-100">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Instant 1-Click Demo Evaluation
              </p>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Click any role below to immediately sign in and explore that role's experience:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDemoClick(ROLES.STUDENT, '/student/dashboard')}
                className="p-2.5 rounded-xl border border-blue-200 bg-blue-50/60 hover:bg-blue-100/70 text-left transition-all flex items-center gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">Aarav (Student)</p>
                  <p className="text-[10px] text-blue-700">Apply & view leave pass</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDemoClick(ROLES.WARDEN, '/warden/dashboard')}
                className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/70 text-left transition-all flex items-center gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0">
                  <Building className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">Rajesh (Warden)</p>
                  <p className="text-[10px] text-amber-800">Verify parent & approve</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDemoClick(ROLES.HEAD_WARDEN, '/head-warden/dashboard')}
                className="p-2.5 rounded-xl border border-purple-200 bg-purple-50/60 hover:bg-purple-100/70 text-left transition-all flex items-center gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">Dr. Sunita (Head)</p>
                  <p className="text-[10px] text-purple-700">Final sign-off & token</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDemoClick(ROLES.SECURITY, '/security/dashboard')}
                className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/70 text-left transition-all flex items-center gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <QrCode className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">Vikram (Security)</p>
                  <p className="text-[10px] text-emerald-800">Scan QR, record exit/ret</p>
                </div>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleDemoClick(ROLES.ADMIN, '/admin/dashboard')}
              className="mt-2 w-full p-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-left transition-all flex items-center justify-center gap-2 text-xs font-bold text-slate-800"
            >
              <UserCheck className="w-4 h-4 text-slate-600" />
              <span>Super Admin Console (Directory, Hostels & Audit Logs)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
