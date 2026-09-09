import React, { useState } from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { SearchBar } from '../../components/tables/SearchBar';
import { Select } from '../../components/forms/Select';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { ParentVerifyModal } from '../../components/modals/ParentVerifyModal';
import { RejectRemarksModal } from '../../components/modals/RejectRemarksModal';
import { BaseModal } from '../../components/modals/BaseModal';
import { LeaveTimeline } from '../../components/leave/LeaveTimeline';
import { formatDate } from '../../utils/helpers';
import { LEAVE_STATUSES } from '../../utils/constants';
import { Check, X, PhoneCall, Eye, ShieldCheck, CheckCircle2 } from 'lucide-react';

export const LeaveRequests = () => {
  const { applications, verifyParent, approveByWarden, rejectApplication } = useLeaves();
  const { user } = useAuth();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modals state
  const [selectedApp, setSelectedApp] = useState(null);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const filtered = applications.filter((app) => {
    const matchesSearch =
      !search ||
      app.studentName.toLowerCase().includes(search.toLowerCase()) ||
      app.studentId.toLowerCase().includes(search.toLowerCase()) ||
      app.id.toLowerCase().includes(search.toLowerCase()) ||
      app.hostel.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'All' || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleOpenVerify = (app) => {
    setSelectedApp(app);
    setIsVerifyModalOpen(true);
  };

  const handleOpenReject = (app) => {
    setSelectedApp(app);
    setIsRejectModalOpen(true);
  };

  const handleOpenDetail = (app) => {
    setSelectedApp(app);
    setIsDetailModalOpen(true);
  };

  const handleApprove = async (app) => {
    await approveByWarden(app.id, {
      remarks: 'Student meets attendance requirements. Authorized by Warden.',
      approvedBy: user?.name || 'Rajesh Kumar',
    });
  };

  const columns = [
    {
      header: 'Student',
      key: 'student',
      render: (row) => (
        <div>
          <span className="font-bold text-slate-900 block">{row.studentName}</span>
          <span className="font-mono text-xs text-blue-600 font-semibold">{row.studentId}</span>
        </div>
      ),
    },
    {
      header: 'Hostel & Room',
      key: 'hostel',
      render: (row) => (
        <span className="text-xs text-slate-700">
          {row.hostel} <strong className="text-slate-900">({row.room})</strong>
        </span>
      ),
    },
    {
      header: 'Leave Type',
      key: 'leaveType',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900 block">{row.leaveType}</span>
          <span className="text-xs text-slate-500">{row.destination}</span>
        </div>
      ),
    },
    {
      header: 'Travel Dates',
      key: 'dates',
      render: (row) => (
        <span className="text-xs text-slate-700 block">
          {formatDate(row.startDate)} → {formatDate(row.endDate)}
        </span>
      ),
    },
    {
      header: 'Parent Consent',
      key: 'parentVerification',
      render: (row) => {
        const isVerified = !!row.parentVerifiedAt || [
          LEAVE_STATUSES.PARENT_VERIFIED,
          LEAVE_STATUSES.PENDING_HEAD_WARDEN,
          LEAVE_STATUSES.APPROVED,
          LEAVE_STATUSES.EXIT_RECORDED,
          LEAVE_STATUSES.COMPLETED,
        ].includes(row.status);

        return isVerified ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
            <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
            Verified
          </span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            icon={PhoneCall}
            onClick={(e) => {
              e.stopPropagation();
              handleOpenVerify(row);
            }}
            className="text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100"
          >
            Verify Now
          </Button>
        );
      },
    },
    {
      header: 'Status',
      key: 'status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      header: 'Actions',
      key: 'actions',
      align: 'right',
      render: (row) => {
        const canApprove =
          row.status === LEAVE_STATUSES.PARENT_VERIFIED ||
          row.status === LEAVE_STATUSES.PENDING_WARDEN ||
          row.parentVerifiedAt;

        const isPending = [
          LEAVE_STATUSES.PENDING_PARENT,
          LEAVE_STATUSES.PARENT_VERIFIED,
          LEAVE_STATUSES.PENDING_WARDEN,
        ].includes(row.status);

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <Button
              size="sm"
              variant="ghost"
              icon={Eye}
              title="View full application"
              onClick={() => handleOpenDetail(row)}
            />

            {isPending && (
              <>
                <Button
                  size="sm"
                  variant="success"
                  icon={Check}
                  disabled={!canApprove}
                  title={canApprove ? 'Forward with Warden Recommendation' : 'Verify parent consent first'}
                  onClick={() => handleApprove(row)}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  icon={X}
                  title="Reject application"
                  onClick={() => handleOpenReject(row)}
                >
                  Reject
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Requests"
        subtitle="Review student leave applications, verify parent consent, and issue warden approvals"
      />

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by student, ID or hostel..."
          className="w-full sm:w-80"
        />

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'All', label: 'All Statuses' },
              { value: 'Pending Parent Verification', label: 'Pending Parent Verification' },
              { value: 'Parent Verified', label: 'Parent Verified' },
              { value: 'Pending Warden Approval', label: 'Pending Warden Approval' },
              { value: 'Pending Head Warden Approval', label: 'Pending Head Warden' },
              { value: 'Approved', label: 'Approved' },
              { value: 'Rejected', label: 'Rejected' },
              { value: 'Exit Recorded', label: 'Exit Recorded' },
            ]}
            className="w-full sm:w-56"
          />
        </div>
      </div>

      {/* Main Requests Table */}
      <DataTable
        columns={columns}
        data={filtered}
        onRowClick={handleOpenDetail}
        emptyTitle="No requests in this view"
        emptyDescription="No leave applications match the selected status or search term."
      />

      {/* Parent Verification Modal */}
      {selectedApp && (
        <ParentVerifyModal
          isOpen={isVerifyModalOpen}
          onClose={() => setIsVerifyModalOpen(false)}
          application={selectedApp}
          onVerify={(details) => verifyParent(selectedApp.id, details)}
        />
      )}

      {/* Reject Remarks Modal */}
      {selectedApp && (
        <RejectRemarksModal
          isOpen={isRejectModalOpen}
          onClose={() => setIsRejectModalOpen(false)}
          application={selectedApp}
          role="Warden"
          onConfirm={(reason) =>
            rejectApplication(selectedApp.id, {
              reason,
              rejectedBy: user?.name || 'Rajesh Kumar',
              role: 'Warden',
            })
          }
        />
      )}

      {/* Detailed View Modal */}
      {selectedApp && (
        <BaseModal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title={`Application Details - ${selectedApp.studentName}`}
          subtitle={`ID: ${selectedApp.id} • ${selectedApp.hostel}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block font-semibold uppercase">Category</span>
                <span className="font-bold text-slate-800 text-sm">{selectedApp.leaveType}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-semibold uppercase">Destination</span>
                <span className="font-bold text-slate-800 text-sm">{selectedApp.destination}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-semibold uppercase">Duration</span>
                <span className="text-slate-800 font-medium">
                  {formatDate(selectedApp.startDate)} to {formatDate(selectedApp.endDate)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block font-semibold uppercase">Parent Phone</span>
                <span className="text-slate-800 font-medium">+91 {selectedApp.parentPhone}</span>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase block mb-1">
                Student Stated Reason:
              </span>
              <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                {selectedApp.reason}
              </p>
            </div>

            <LeaveTimeline application={selectedApp} />

            <div className="pt-2 flex justify-end">
              <Button variant="secondary" onClick={() => setIsDetailModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </BaseModal>
      )}
    </div>
  );
};
