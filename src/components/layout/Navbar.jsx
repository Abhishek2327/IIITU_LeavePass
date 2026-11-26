import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS, ROLES } from '../../utils/constants';
import { mockStorage } from '../../services/mockStorage';
import { Menu, Bell, ShieldCheck, UserCheck, ArrowRight } from 'lucide-react';

export const Navbar = ({ onOpenSidebar }) => {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [parentNotifications, setParentNotifications] = useState([]);

  useEffect(() => {
    const load = () => {
      if (role === ROLES.PARENT) {
        const notifs = mockStorage.getParentNotifications();
        setParentNotifications(notifs);
      }
    };
    load();
    window.addEventListener('lam_storage_change', load);
    return () => window.removeEventListener('lam_storage_change', load);
  }, [role]);

  const defaultNotifications = [
    { id: 1, title: 'Security Check Alert', message: 'Gate #1 scanner active for evening curfew', time: '10m ago' },
    { id: 2, title: 'Hostel Policy Updated', message: 'Weekend return cutoff extended to 9:00 PM', time: '2h ago' },
  ];

  const unreadParentCount = parentNotifications.filter((n) => !n.read).length;
  const displayList = role === ROLES.PARENT ? parentNotifications.slice(0, 4) : defaultNotifications;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between shadow-subtle">
      {/* Left items: Mobile toggle + Breadcrumb/Campus identifier */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          {role === ROLES.PARENT ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300 shadow-sm">
              <UserCheck className="w-3.5 h-3.5 text-amber-600" />
              IIITU LeavePass • Parent Portal
            </span>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              IIIT Una • Hostel Safety Network
            </span>
          )}
          <span className="text-xs text-slate-400 hidden md:inline">• Saloh Campus 2026-27</span>
        </div>
      </div>

      {/* Right items: Notification bell + Current user pill */}
      <div className="flex items-center gap-3">
        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors relative"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {(role === ROLES.PARENT ? unreadParentCount > 0 : true) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-600 ring-2 ring-white" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-4 z-50 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h4 className="text-sm font-bold text-slate-900">
                  {role === ROLES.PARENT ? 'Parent Alerts' : 'Notifications'}
                </h4>
                <span className="text-[11px] text-blue-600 font-medium">
                  {role === ROLES.PARENT ? `${unreadParentCount} Unread` : '2 New'}
                </span>
              </div>
              <div className="divide-y divide-slate-100 mt-2 max-h-72 overflow-y-auto">
                {displayList.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      setShowNotifications(false);
                      if (role === ROLES.PARENT) {
                        navigate(n.link || '/parent/notifications');
                      }
                    }}
                    className="py-2.5 first:pt-0 last:pb-0 cursor-pointer hover:bg-slate-50 px-1 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-800">{n.title}</p>
                      {n.read === false && (
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      {n.time || (n.timestamp ? new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent')}
                    </span>
                  </div>
                ))}
              </div>
              {role === ROLES.PARENT && (
                <div className="pt-2 border-t border-slate-100 mt-2">
                  <Link
                    to="/parent/notifications"
                    onClick={() => setShowNotifications(false)}
                    className="w-full text-center text-xs text-blue-600 hover:text-blue-700 font-semibold py-1 flex items-center justify-center gap-1"
                  >
                    <span>View all notifications</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>

        {/* User profile header pill */}
        <Link
          to={role === ROLES.PARENT ? '/parent/profile' : '/student/profile'}
          className="flex items-center gap-2 pl-3 border-l border-slate-200 hover:opacity-90 transition-opacity"
        >
          <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
            {user?.avatar ? (
              <img src={user.avatar} alt={role === ROLES.ADMIN ? 'Dr. Prince Sharma' : user.name} className="w-full h-full object-cover" />
            ) : (
              role === ROLES.ADMIN ? 'PS' : user?.name?.[0] || 'U'
            )}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-bold text-slate-900 leading-tight">
              {role === ROLES.ADMIN ? 'Dr. Prince Sharma' : user?.name || 'Guest User'}
            </p>
            <p className="text-[10px] font-medium text-slate-500 uppercase">{ROLE_LABELS[role] || role}</p>
          </div>
        </Link>
      </div>
    </header>
  );
};
