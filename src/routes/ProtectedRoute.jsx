import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../utils/constants';

export const ProtectedRoute = ({ allowedRoles = [], children }) => {
  const { user, role, isAuthenticated } = useAuth();
  const location = useLocation();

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
