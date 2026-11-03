import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../utils/constants';

export const ProtectedRoute = ({ allowedRoles = [], children }) => {
  const { user, role, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    // Redirect to the user's role-specific dashboard instead of crashing
    const defaultDashboards = {
      [ROLES.STUDENT]: '/student/dashboard',
      [ROLES.WARDEN]: '/warden/dashboard',
      [ROLES.HEAD_WARDEN]: '/head-warden/dashboard',
      [ROLES.SECURITY]: '/security/dashboard',
      [ROLES.ADMIN]: '/admin/dashboard',
      [ROLES.PARENT]: '/parent/dashboard',
    };

    return <Navigate to={defaultDashboards[role] || '/login'} replace />;
  }

  return children;
};
