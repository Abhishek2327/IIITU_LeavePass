import React, { useState } from 'react';
import { BaseModal } from './BaseModal';
import { Button } from '../common/Button';
import { FormInput } from '../forms/FormInput';
import { Textarea } from '../forms/Textarea';
import { Phone, ShieldCheck, CheckCircle2, MessageSquare, UserCheck } from 'lucide-react';

export const ParentVerifyModal = ({
  isOpen,
  onClose,
  onVerify,
  application,
}) => {
  const [method, setMethod] = useState('call'); // 'call' | 'otp'
  const [callNotes, setCallNotes] = useState('Spoke with parent/guardian. Confirmed purpose of leave and travel dates.');
  const [otpValue, setOtpValue] = useState('849201');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!application) return null;

  const handleVerify = async () => {
    setLoading(true);
    try {
      await onVerify({
        method: method === 'call' ? 'Phone Call Confirmation' : 'SMS OTP Verified',
        notes: method === 'call' ? callNotes : `Verified with 6-digit OTP sent to ${application.parentPhone}`,
      });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Parent / Guardian Consent Verification"
      subtitle={`Application #${application.id} - ${application.studentName}`}
      maxWidth="max-w-xl"
    >
      <div className="flex flex-col gap-5">
        {/* Student & Parent Info Strip */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Student Info
            </span>
            <p className="text-sm font-bold text-slate-900">{application.studentName}</p>
            <p className="text-xs text-slate-500">
              {application.studentId} • {application.hostel} ({application.room})
            </p>
          </div>
          <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-slate-200 pt-2 sm:pt-0 sm:pl-4">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Guardian Details
            </span>
            <p className="text-sm font-bold text-slate-900">{application.parentName}</p>
            <p className="text-xs text-blue-600 font-medium flex items-center gap-1 sm:justify-end">
              <Phone className="w-3.5 h-3.5" />
              +91 {application.parentPhone}
            </p>
          </div>
        </div>

        {/* Verification Method Tabs */}
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-2">
            Select Verification Channel
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMethod('call')}
              className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                method === 'call'
                  ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div
                className={`p-2 rounded-lg ${
                  method === 'call' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Phone Call</p>
                <p className="text-xs text-slate-500 mt-0.5">Warden calls guardian directly</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setMethod('otp');
                setOtpSent(true);
              }}
              className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                method === 'otp'
                  ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div
                className={`p-2 rounded-lg ${
                  method === 'otp' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">SMS OTP</p>
                <p className="text-xs text-slate-500 mt-0.5">Automated SMS with 6-digit code</p>
              </div>
            </button>
          </div>
        </div>

        {/* Method Details */}
        {method === 'call' ? (
          <div className="flex flex-col gap-3">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Call <strong className="text-amber-900">+91 {application.parentPhone}</strong>. Verify that the parent is aware of departure to <strong>{application.destination}</strong> on <strong>{application.startDate}</strong>.
              </span>
            </div>
            <Textarea
              label="Warden Call Notes / Verification Remarks"
              rows={3}
              value={callNotes}
              onChange={(e) => setCallNotes(e.target.value)}
              placeholder="Record details of conversation with parent..."
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Simulated 6-digit OTP dispatched to <strong className="text-blue-950">+91 {application.parentPhone}</strong>. In production this sends via SMS Gateway.
              </span>
            </div>
            <FormInput
              label="Enter Guardian OTP Code"
              value={otpValue}
              onChange={(e) => setOtpValue(e.target.value)}
              placeholder="Enter 6-digit OTP"
              hint="Pre-filled for demonstration"
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleVerify}
            loading={loading}
            icon={CheckCircle2}
          >
            Mark as Parent Verified
          </Button>
        </div>
      </div>
    </BaseModal>
  );
};
