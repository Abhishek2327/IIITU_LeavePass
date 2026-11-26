import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES, ROLE_LABELS } from '../../utils/constants';
import {
  LayoutDashboard,
  FilePlus,
  FileText,
  QrCode,
  User,
  LogOut,
  CheckSquare,
  PhoneCall,
  CheckCircle,
  XCircle,
  Users,
  ShieldAlert,
  ShieldCheck,
  Building2,
  Lock,
  BarChart3,
  ClipboardList,
  Sliders,
  ScanLine,
  ArrowRightLeft,
  CalendarCheck,
  History,
  DoorOpen,
  Bell,
} from 'lucide-react';

export const Sidebar = ({ isOpen, onClose }) => {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getNavLinks = () => {
    switch (role) {
      case ROLES.STUDENT:
        return [
          { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/student/apply', label: 'Apply for Leave', icon: FilePlus },
          { to: '/student/applications', label: 'My Applications', icon: FileText },
          { to: '/student/pass', label: 'Digital Leave Pass', icon: QrCode },
          { to: '/student/profile', label: 'Profile', icon: User },
        ];
      case ROLES.WARDEN:
        return [
          { to: '/warden/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/warden/requests', label: 'Leave Requests', icon: FileText },
          { to: '/warden/verification', label: 'Parent Verification', icon: PhoneCall },
          { to: '/warden/approved', label: 'Approved Leaves', icon: CheckCircle },
          { to: '/warden/rejected', label: 'Rejected Leaves', icon: XCircle },
          { to: '/warden/students', label: 'Hostel Students', icon: Users },
          { to: '/warden/profile', label: 'Profile', icon: User },
        ];
      case ROLES.HEAD_WARDEN:
        return [
          { to: '/head-warden/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/head-warden/approvals', label: 'Final Approvals', icon: CheckSquare },
          { to: '/head-warden/approved', label: 'Approved Leaves', icon: CheckCircle },
          { to: '/head-warden/rejected', label: 'Rejected Leaves', icon: XCircle },
          { to: '/head-warden/history', label: 'Leave History', icon: History },
          { to: '/head-warden/reports', label: 'Analytics & Reports', icon: BarChart3 },
          { to: '/head-warden/profile', label: 'Profile', icon: User },
        ];
      case ROLES.SECURITY:
        return [
          { to: '/security/dashboard', label: 'Gate Terminal', icon: LayoutDashboard },
          { to: '/security/scan', label: 'Scan QR Code', icon: ScanLine },
          { to: '/security/active', label: 'Active Leaves Outside', icon: ArrowRightLeft },
          { to: '/security/exits', label: 'Exit Records', icon: DoorOpen },
          { to: '/security/returns', label: 'Return Verification', icon: CalendarCheck },
          { to: '/security/history', label: 'Gate Pass History', icon: History },
          { to: '/security/profile', label: 'Profile', icon: User },
        ];
      case ROLES.ADMIN:
        return [
          { to: '/admin/dashboard', label: 'Admin Overview', icon: LayoutDashboard },
          { to: '/admin/students', label: 'Student Directory', icon: Users },
          { to: '/admin/wardens', label: 'Wardens & Staff', icon: ShieldAlert },
          { to: '/admin/guards', label: 'Security Guards', icon: ShieldCheck },
          { to: '/admin/hostels', label: 'Hostel Facilities', icon: Building2 },
          { to: '/admin/permissions', label: 'Roles & Permissions', icon: Lock },
          { to: '/admin/leaves', label: 'All Leave Records', icon: ClipboardList },
          { to: '/admin/reports', label: 'System Reports', icon: BarChart3 },
          { to: '/admin/audit', label: 'Audit Logs', icon: History },
          { to: '/admin/settings', label: 'Settings', icon: Sliders },
        ];
      case ROLES.PARENT:
        return [
          { to: '/parent/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/parent/verification-requests', label: 'Leave Verification', icon: ShieldCheck },
          { to: '/parent/movement-history', label: 'Student Movement History', icon: History },
          { to: '/parent/active-leaves', label: 'Active Leaves', icon: DoorOpen },
          { to: '/parent/notifications', label: 'Notifications', icon: Bell },
          { to: '/parent/profile', label: 'Profile', icon: User },
        ];
      default:
        return [];
    }
  };

  const navLinks = getNavLinks();

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-40 w-64 bg-slate-900 text-white flex flex-col border-r border-slate-800 transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Branding */}
        <div className="h-16 flex items-center px-6 border-b border-slate-800 gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-600 via-blue-600 to-sky-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold font-display tracking-tight text-white leading-none">
              IIITU LeavePass
            </h1>
            <span className="text-[10px] uppercase font-semibold tracking-wider text-orange-400">
              IIIT Una Portal
            </span>
          </div>
        </div>

        {/* Role Badge Indicator */}
        <div className="px-6 py-3 bg-slate-800/60 border-b border-slate-800/80 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-400">Portal Role</span>
          <span className="text-xs font-bold text-blue-400 bg-blue-950/80 px-2 py-0.5 rounded-md border border-blue-800/50 uppercase">
            {role?.replace('_', ' ') || 'Guest'}
          </span>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3 mb-3 px-2">
            <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-white shrink-0 overflow-hidden">
              {user?.avatar ? (
                <img src={user.avatar} alt={role === ROLES.ADMIN ? 'Dr. Prince Sharma' : user.name} className="w-full h-full object-cover" />
              ) : (
                role === ROLES.ADMIN ? 'PS' : user?.name?.[0] || 'U'
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {role === ROLES.ADMIN ? 'Dr. Prince Sharma' : user?.name || 'User'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {role === ROLES.ADMIN
                  ? 'princesharma@iiitu.ac.in'
                  : user?.studentId || user?.email || user?.designation || ROLE_LABELS[role]}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 border border-slate-800 hover:border-rose-900/50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};
