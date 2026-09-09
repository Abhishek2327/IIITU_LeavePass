import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLeaves } from '../../context/LeaveContext';
import { LEAVE_STATUSES } from '../../utils/constants';
import { PageHeader } from '../../components/layout/PageHeader';
import { LeavePass } from '../../components/leave/LeavePass';
import { EmptyState } from '../../components/common/EmptyState';
import { QrCode, PlusCircle } from 'lucide-react';

export const LeavePassView = () => {
  const { user } = useAuth();
  const { applications } = useLeaves();
  const navigate = useNavigate();

  // Find latest active or approved pass
  const activePass = applications.find(
    (a) =>
      a.studentId === user?.studentId &&
      (a.status === LEAVE_STATUSES.APPROVED || a.status === LEAVE_STATUSES.EXIT_RECORDED)
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="Active Digital Leave Pass"
        subtitle="Present this official verifiable pass with QR code to the gate security officer"
      />

      {activePass ? (
        <LeavePass application={activePass} />
      ) : (
        <EmptyState
          icon={QrCode}
          title="No Active Leave Pass Available"
          description="You do not currently have any approved leave pass. Once your application is given final approval by the Head Warden, your verifiable gate pass will appear here."
          actionLabel="Apply for New Leave"
          onAction={() => navigate('/student/apply')}
        />
      )}
    </div>
  );
};
