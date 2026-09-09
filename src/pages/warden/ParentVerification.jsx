import React, { useState } from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Button } from '../../components/common/Button';
import { ParentVerifyModal } from '../../components/modals/ParentVerifyModal';
import { formatDate } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import { Phone, PhoneCall, ShieldCheck, Check } from 'lucide-react';

export const ParentVerification = () => {
  const { applications, verifyParent } = useLeaves();
  const [selectedApp, setSelectedApp] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Applications needing parent verification
  const pendingList = applications.filter(
    (a) => a.status === LEAVE_STATUSES.PENDING_PARENT
  );

  const columns = [
    {
      header: 'Student',
      key: 'student',
      render: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.studentName}</span>
          <span className="text-xs text-slate-500">{row.studentId} • Room {row.room}</span>
        </div>
      ),
    },
    {
      header: 'Parent / Guardian',
      key: 'parent',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900 block">{row.parentName}</span>
          <span className="text-xs text-blue-600 font-mono font-medium flex items-center gap-1">
            <Phone className="w-3 h-3" />
            +91 {row.parentPhone}
          </span>
        </div>
      ),
    },
    {
      header: 'Destination & Reason',
      key: 'dest',
      render: (row) => (
        <div className="max-w-xs">
          <span className="font-medium text-slate-800 text-xs block">{row.destination}</span>
          <p className="text-[11px] text-slate-500 truncate">{row.reason}</p>
        </div>
      ),
    },
    {
      header: 'Requested Travel',
      key: 'dates',
      render: (row) => (
        <span className="text-xs text-slate-700 block">
          {formatDate(row.startDate)} to {formatDate(row.endDate)}
        </span>
      ),
    },
    {
      header: 'Action',
      key: 'action',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant="primary"
          icon={PhoneCall}
          onClick={() => {
            setSelectedApp(row);
            setIsModalOpen(true);
          }}
        >
          Verify Consent
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parent Verification Desk"
        subtitle="Contact guardians to confirm student travel plans before warden approval"
        badge={
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            {pendingList.length} Pending
          </span>
        }
      />

      <DataTable
        columns={columns}
        data={pendingList}
        emptyTitle="All Parents Verified!"
        emptyDescription="There are currently no leave applications awaiting parent or guardian phone/OTP verification."
      />

      {selectedApp && (
        <ParentVerifyModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          application={selectedApp}
          onVerify={(details) => verifyParent(selectedApp.id, details)}
        />
      )}
    </div>
  );
};
