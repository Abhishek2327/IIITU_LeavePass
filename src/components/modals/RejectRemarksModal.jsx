import React, { useState } from 'react';
import { BaseModal } from './BaseModal';
import { Textarea } from '../forms/Textarea';
import { Button } from '../common/Button';
import { AlertCircle } from 'lucide-react';

export const RejectRemarksModal = ({
  isOpen,
  onClose,
  onConfirm,
  application,
  _role = 'Warden',
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please provide a reason for rejecting this leave application.');
      return;
    }

    setLoading(true);
    try {
      await onConfirm(reason);
      setReason('');
      setError('');
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to reject application');
    } finally {
      setLoading(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Reject Leave Application"
      subtitle={application ? `Application #${application.id} - ${application.studentName}` : ''}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs text-rose-800">
            <p className="font-semibold">Rejection is an irreversible action.</p>
            <p className="mt-0.5 text-rose-700">
              The student will receive this reason in their notification and timeline log.
            </p>
          </div>
        </div>

        <Textarea
          label="Reason for Rejection"
          required
          rows={4}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError('');
          }}
          placeholder="E.g., Mid-term examination scheduled, lack of parental consent, prior disciplinary flag..."
          error={error}
        />

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={loading}>
            Confirm Rejection
          </Button>
        </div>
      </form>
    </BaseModal>
  );
};
