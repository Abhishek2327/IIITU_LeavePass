import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../utils/constants';

// Layouts & Guards
import { AppLayout } from '../layouts/AppLayout';
import { ProtectedRoute } from './ProtectedRoute';

// Auth Pages
import { Login } from '../pages/auth/Login';
import { Unauthorized } from '../pages/auth/Unauthorized';

// Student Pages
import { StudentDashboard } from '../pages/student/StudentDashboard';
import { ApplyLeave } from '../pages/student/ApplyLeave';
import { MyApplications } from '../pages/student/MyApplications';
import { ApplicationDetail } from '../pages/student/ApplicationDetail';
import { LeavePassView } from '../pages/student/LeavePassView';
import { StudentProfile } from '../pages/student/StudentProfile';

// Warden Pages
import { WardenDashboard } from '../pages/warden/WardenDashboard';
import { LeaveRequests } from '../pages/warden/LeaveRequests';
import { ParentVerification } from '../pages/warden/ParentVerification';
import { ApprovedLeaves } from '../pages/warden/ApprovedLeaves';
import { RejectedLeaves } from '../pages/warden/RejectedLeaves';
import { HostelStudents } from '../pages/warden/HostelStudents';

// Head Warden Pages
import { HeadWardenDashboard } from '../pages/headWarden/HeadWardenDashboard';
import { FinalApprovals } from '../pages/headWarden/FinalApprovals';
import { HeadWardenReports } from '../pages/headWarden/HeadWardenReports';
import { HeadWardenHistory } from '../pages/headWarden/HeadWardenHistory';

// Security Guard Pages
import { SecurityDashboard } from '../pages/security/SecurityDashboard';
import { ScanQR } from '../pages/security/ScanQR';
import { ActiveLeaves } from '../pages/security/ActiveLeaves';
import { ExitRecords } from '../pages/security/ExitRecords';
import { ReturnVerification } from '../pages/security/ReturnVerification';
import { GateHistory } from '../pages/security/GateHistory';

// Super Admin Pages
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { StudentsManage } from '../pages/admin/StudentsManage';
import { StaffManage } from '../pages/admin/StaffManage';
import { HostelsManage } from '../pages/admin/HostelsManage';
import { RolesPermissions } from '../pages/admin/RolesPermissions';
import { LeaveRecords } from '../pages/admin/LeaveRecords';
import { AdminReports } from '../pages/admin/AdminReports';
import { AuditLogs } from '../pages/admin/AuditLogs';
import { AdminSettings } from '../pages/admin/AdminSettings';

// Parent Pages
import { ParentDashboard } from '../pages/parent/ParentDashboard';
import { LeaveVerificationRequests } from '../pages/parent/LeaveVerificationRequests';
import { ParentVerificationDetail } from '../pages/parent/ParentVerificationDetail';
import { StudentMovementHistory } from '../pages/parent/StudentMovementHistory';
import { ParentActiveLeaves } from '../pages/parent/ParentActiveLeaves';
import { ParentNotifications } from '../pages/parent/ParentNotifications';
import { ParentProfile } from '../pages/parent/ParentProfile';

export const AppRouter = () => {
  const { role, isAuthenticated, loading } = useAuth();

  // If restoring session, show loading indicator instead of premature redirect
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading IIITU LeavePass...</p>
        </div>
      </div>
    );
  }

  // Determine landing route based on authenticated role
  const getDefaultRoute = () => {
    if (!isAuthenticated) return '/login';
    switch (role) {
      case ROLES.STUDENT:
        return '/student/dashboard';
      case ROLES.WARDEN:
        return '/warden/dashboard';
      case ROLES.HEAD_WARDEN:
        return '/head-warden/dashboard';
      case ROLES.SECURITY:
        return '/security/dashboard';
      case ROLES.ADMIN:
        return '/admin/dashboard';
      case ROLES.PARENT:
        return '/parent/dashboard';
      default:
        return '/login';
    }
  };

  return (
    <Routes>
      {/* Public / Auth */}
      <Route path="/login" element={<Login />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* Root redirect */}
      <Route path="/" element={<Navigate to={getDefaultRoute()} replace />} />

      {/* Main Authenticated Layout */}
      <Route element={<AppLayout />}>
        {/* Student Module */}
        <Route
          path="/student/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/apply"
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <ApplyLeave />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/applications"
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <MyApplications />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/applications/:id"
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <ApplicationDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/pass"
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <LeavePassView />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/profile"
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <StudentProfile />
            </ProtectedRoute>
          }
        />

        {/* Warden Module */}
        <Route
          path="/warden/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.WARDEN]}>
              <WardenDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/warden/requests"
          element={
            <ProtectedRoute allowedRoles={[ROLES.WARDEN]}>
              <LeaveRequests />
            </ProtectedRoute>
          }
        />
        <Route
          path="/warden/verification"
          element={
            <ProtectedRoute allowedRoles={[ROLES.WARDEN]}>
              <ParentVerification />
            </ProtectedRoute>
          }
        />
        <Route
          path="/warden/approved"
          element={
            <ProtectedRoute allowedRoles={[ROLES.WARDEN]}>
              <ApprovedLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/warden/rejected"
          element={
            <ProtectedRoute allowedRoles={[ROLES.WARDEN]}>
              <RejectedLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/warden/students"
          element={
            <ProtectedRoute allowedRoles={[ROLES.WARDEN]}>
              <HostelStudents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/warden/profile"
          element={
            <ProtectedRoute allowedRoles={[ROLES.WARDEN]}>
              <StudentProfile />
            </ProtectedRoute>
          }
        />

        {/* Head Warden Module */}
        <Route
          path="/head-warden/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HEAD_WARDEN]}>
              <HeadWardenDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/head-warden/approvals"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HEAD_WARDEN]}>
              <FinalApprovals />
            </ProtectedRoute>
          }
        />
        <Route
          path="/head-warden/approved"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HEAD_WARDEN]}>
              <ApprovedLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/head-warden/rejected"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HEAD_WARDEN]}>
              <RejectedLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/head-warden/history"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HEAD_WARDEN]}>
              <HeadWardenHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/head-warden/reports"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HEAD_WARDEN]}>
              <HeadWardenReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/head-warden/profile"
          element={
            <ProtectedRoute allowedRoles={[ROLES.HEAD_WARDEN]}>
              <StudentProfile />
            </ProtectedRoute>
          }
        />

        {/* Security Guard Module */}
        <Route
          path="/security/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.SECURITY]}>
              <SecurityDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security/scan"
          element={
            <ProtectedRoute allowedRoles={[ROLES.SECURITY]}>
              <ScanQR />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security/active"
          element={
            <ProtectedRoute allowedRoles={[ROLES.SECURITY]}>
              <ActiveLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security/exits"
          element={
            <ProtectedRoute allowedRoles={[ROLES.SECURITY]}>
              <ExitRecords />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security/returns"
          element={
            <ProtectedRoute allowedRoles={[ROLES.SECURITY]}>
              <ReturnVerification />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security/history"
          element={
            <ProtectedRoute allowedRoles={[ROLES.SECURITY]}>
              <GateHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security/profile"
          element={
            <ProtectedRoute allowedRoles={[ROLES.SECURITY]}>
              <StudentProfile />
            </ProtectedRoute>
          }
        />

        {/* Super Admin Module */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/students"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <StudentsManage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/wardens"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <StaffManage defaultCategory="warden" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/guards"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <StaffManage defaultCategory="security" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/hostels"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <HostelsManage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/permissions"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <RolesPermissions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/leaves"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <LeaveRecords />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/audit"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AuditLogs />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
              <AdminSettings />
            </ProtectedRoute>
          }
        />

        {/* Parent Module */}
        <Route
          path="/parent/dashboard"
          element={
            <ProtectedRoute allowedRoles={[ROLES.PARENT]}>
              <ParentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/parent/verification-requests"
          element={
            <ProtectedRoute allowedRoles={[ROLES.PARENT]}>
              <LeaveVerificationRequests />
            </ProtectedRoute>
          }
        />
        <Route
          path="/parent/verification-requests/:id"
          element={
            <ProtectedRoute allowedRoles={[ROLES.PARENT]}>
              <ParentVerificationDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/parent/movement-history"
          element={
            <ProtectedRoute allowedRoles={[ROLES.PARENT]}>
              <StudentMovementHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/parent/active-leaves"
          element={
            <ProtectedRoute allowedRoles={[ROLES.PARENT]}>
              <ParentActiveLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/parent/notifications"
          element={
            <ProtectedRoute allowedRoles={[ROLES.PARENT]}>
              <ParentNotifications />
            </ProtectedRoute>
          }
        />
        <Route
          path="/parent/profile"
          element={
            <ProtectedRoute allowedRoles={[ROLES.PARENT]}>
              <ParentProfile />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
