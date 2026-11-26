import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/constants';
import { useNavigate } from 'react-router-dom';
import { Users, RotateCcw, ChevronUp, ChevronDown, Check } from 'lucide-react';

export const QuickDemoSwitcher = () => {
  const { user, role, quickSwitchRole, resetAllData } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const personas = [
    { role: ROLES.STUDENT, name: 'Aarav Sharma (Student)', path: '/student/dashboard', color: 'hover:border-blue-400' },
    { role: ROLES.PARENT, name: 'Suresh Sharma (Parent)', path: '/parent/dashboard', color: 'hover:border-teal-400' },
    { role: ROLES.WARDEN, name: 'Rajesh Kumar (Warden)', path: '/warden/dashboard', color: 'hover:border-amber-400' },
    { role: ROLES.HEAD_WARDEN, name: 'Dr. Sunita Verma (Head Warden)', path: '/head-warden/dashboard', color: 'hover:border-purple-400' },
    { role: ROLES.SECURITY, name: 'Vikram Singh (Security Guard)', path: '/security/dashboard', color: 'hover:border-emerald-400' },
    { role: ROLES.ADMIN, name: 'Prince Sharma (Super Admin)', path: '/admin/dashboard', color: 'hover:border-rose-400' },
  ];

  const handleSelectRole = async (targetRole, targetPath) => {
    await quickSwitchRole(targetRole);
    navigate(targetPath);
  };

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 max-w-4xl w-[95%] sm:w-auto">
      <div className="bg-slate-900/95 backdrop-blur-md text-white px-4 py-2.5 rounded-2xl shadow-2xl border border-slate-700/80 flex flex-wrap items-center gap-3">
        {/* Header Indicator */}
        <div className="flex items-center gap-2 pr-2 border-r border-slate-700">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold tracking-wider uppercase text-slate-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden md:inline">Demo Persona:</span>
          </span>
          <span className="text-xs font-bold text-white truncate max-w-[120px] sm:max-w-none">
            {user ? (role === ROLES.ADMIN ? 'Prince' : user.name.split(' ')[0]) : 'Guest'}
          </span>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="text-slate-400 hover:text-white p-0.5 ml-1 transition-colors"
            title={collapsed ? 'Expand Switcher' : 'Collapse Switcher'}
          >
            {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {!collapsed && (
          <>
            {/* Quick Persona Buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 scrollbar-none">
              {personas.map((p) => {
                const isActive = role === p.role;
                return (
                  <button
                    key={p.role}
                    onClick={() => handleSelectRole(p.role, p.path)}
                    className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-all duration-150 flex items-center gap-1 shrink-0 ${
                      isActive
                        ? 'bg-blue-600 text-white font-semibold shadow-sm'
                        : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    {isActive && <Check className="w-3 h-3 text-white" />}
                    {p.name.split(' ')[0]} ({p.role.replace('_', ' ')})
                  </button>
                );
              })}
            </div>

            {/* Reset Factory Seed Button */}
            <div className="pl-2 border-l border-slate-700 flex items-center">
              <button
                onClick={resetAllData}
                className="text-xs text-slate-400 hover:text-amber-400 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-800 transition-colors"
                title="Reset all leave records to default mock data"
              >
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">Reset Demo</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
