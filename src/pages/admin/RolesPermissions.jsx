import React, { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../../services/api/adminApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { Check, X } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';

export const RolesPermissions = () => {
  const [permissions, setPermissions] = useState([]);
  const { showToast } = useNotification();

  const loadData = useCallback(() => {
    let ignore = false;
    adminApi.getPermissions().then((data) => {
      if (!ignore) {
        setPermissions(data);
      }
    });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    const cleanup = loadData();
    return () => cleanup?.();
  }, [loadData]);

  const handleToggle = async (permId, roleKey, currentValue) => {
    await adminApi.updatePermission(permId, roleKey, !currentValue);
    setPermissions((prev) =>
      prev.map((p) => (p.id === permId ? { ...p, [roleKey]: !currentValue } : p))
    );
    showToast({
      type: 'info',
      title: 'Permission Updated',
      message: `Toggled permission for ${roleKey.replace('_', ' ')}`,
      duration: 2000,
    });
  };

  const roles = [
    { key: 'student', label: 'Student' },
    { key: 'parent', label: 'Parent / Guardian' },
    { key: 'warden', label: 'Hostel Warden' },
    { key: 'head_warden', label: 'Head Warden' },
    { key: 'security', label: 'Security Guard' },
    { key: 'admin', label: 'Super Admin' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Role-Based Access Control (RBAC) Matrix"
        subtitle="Manage granular permission rights across all 6 user personas in real-time"
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            Live Policy Engine
          </span>
        }
      />

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-4 px-6">Permission Capability</th>
                {roles.map((r) => (
                  <th key={r.key} className="py-4 px-4 text-center">
                    {r.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {permissions.map((perm) => (
                <tr key={perm.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-800 text-xs sm:text-sm">
                    {perm.name}
                  </td>
                  {roles.map((role) => {
                    const isGranted = !!perm[role.key];
                    const isImmutableAdmin = role.key === 'admin';

                    return (
                      <td key={role.key} className="py-4 px-4 text-center">
                        <button
                          type="button"
                          disabled={isImmutableAdmin}
                          onClick={() => handleToggle(perm.id, role.key, isGranted)}
                          className={`w-7 h-7 rounded-xl inline-flex items-center justify-center transition-all ${
                            isGranted
                              ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/20'
                              : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                          } ${isImmutableAdmin ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
                          title={
                            isImmutableAdmin
                              ? 'Super Admin has permanent full authority'
                              : `Click to ${isGranted ? 'revoke' : 'grant'} permission`
                          }
                        >
                          {isGranted ? <Check className="w-4 h-4 stroke-[3]" /> : <X className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
