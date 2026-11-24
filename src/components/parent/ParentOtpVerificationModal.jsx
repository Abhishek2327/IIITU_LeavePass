import React, { useState, useEffect } from 'react';
import { BaseModal } from '../modals/BaseModal';
import { Button } from '../common/Button';
import { FormInput } from '../forms/FormInput';
import { Textarea } from '../forms/Textarea';
import { realParentApi } from '../../services/api/realParentApi';
import {
  ShieldCheck,
  Smartphone,
  KeyRound,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';

export const ParentOtpVerificationModal = ({
  isOpen,
  onClose,
  application,
  parent,
  onVerifyAndRespond,
}) => {
  // Modal internal workflow steps:
  // 'initial' -> 'otp_entry' -> 'decision' -> 'confirm_reject'
  const [step, setStep] = useState('initial');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpSuccess, setOtpSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [demoNotice, setDemoNotice] = useState('');
  const [loading, setLoading] = useState(false);

  // Decision state
  const [remarks, setRemarks] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState('');

  // Reset state during render when modal opens (official React pattern)
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setStep('initial');
      setOtp('');
      setOtpError('');
      setOtpSuccess(false);
      setCooldown(0);
      setDemoNotice('');
      setRemarks('');
      setRejectionReason('');
      setRejectionError('');
      setLoading(false);
    }
  }

  // Cooldown countdown timer
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!application) return null;

  const maskedPhone =
    parent?.maskedContact ||
    (parent?.mobile ? `******${parent.mobile.slice(-4)}` : '******5678');

  // Trigger Send OTP via backend OTP challenge service
  const handleSendOtp = async () => {
    setLoading(true);
    setOtpError('');
    try {
      try {
        await realParentApi.resendOtp(application.id);
      } catch (resendErr) {
        // If cooldown is active (429), an active challenge may already exist
        if (resendErr?.status !== 429) {
          throw resendErr;
        }
      }
      const otpData = await realParentApi.getOtp(application.id);
      setStep('otp_entry');
      setCooldown(60);
      setOtp('');
      if (otpData?.otp) {
        setDemoNotice(`Dev Mode: Generated OTP is ${otpData.otp}`);
      } else {
        setDemoNotice('Verification OTP sent to your registered phone.');
      }
    } catch (err) {
      setOtpError(err.message || 'Failed to generate OTP');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP via backend
  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    setOtpError('');
    setLoading(true);
    try {
      await realParentApi.resendOtp(application.id);
      const otpData = await realParentApi.getOtp(application.id);
      setCooldown(60);
      setOtp('');
      if (otpData?.otp) {
        setDemoNotice(`Dev Mode: New OTP generated: ${otpData.otp}`);
      } else {
        setDemoNotice('New OTP dispatched to your registered phone.');
      }
    } catch (err) {
      setOtpError(err.message || 'Failed to resend OTP');
    } finally {
      setLoading(false);
    }
  };

  // Validate OTP format locally before moving to decision step
  const handleVerifyOtp = () => {
    setOtpError('');
    const trimmed = otp.trim();
    if (!trimmed) {
      setOtpError('OTP is required. Please enter the 6-digit verification code.');
      return;
    }
    if (!/^\d{6}$/.test(trimmed)) {
      setOtpError('OTP must be exactly 6 numeric digits.');
      return;
    }

    setStep('decision');
  };

  // Submit Approval with OTP to backend
  const handleApprove = async () => {
    setLoading(true);
    setOtpError('');
    try {
      await onVerifyAndRespond({
        decision: 'approve',
        remarks: remarks.trim() || 'Parent verified and approved via OTP confirmation.',
        otp: otp.trim(),
        otpVerified: true,
      });
      onClose();
    } catch (err) {
      setOtpError(err.message || 'OTP verification failed');
      setStep('otp_entry');
    } finally {
      setLoading(false);
    }
  };

  // Check Rejection validation and prompt confirmation
  const handleInitiateReject = () => {
    if (!rejectionReason.trim()) {
      setRejectionError('Rejection reason is required. Please explain why leave is not permitted.');
      return;
    }
    setRejectionError('');
    setStep('confirm_reject');
  };

  // Submit Rejection with OTP to backend
  const handleConfirmReject = async () => {
    setLoading(true);
    setOtpError('');
    try {
      await onVerifyAndRespond({
        decision: 'reject',
        remarks: rejectionReason.trim(),
        otp: otp.trim(),
        otpVerified: true,
      });
      onClose();
    } catch (err) {
      setOtpError(err.message || 'OTP verification failed');
      setStep('otp_entry');
    } finally {
      setLoading(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Parent Consent & Verification"
      subtitle={`Application #${application.id} • ${application.studentName}`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        {/* Development Demo Notice Banner */}
        <div className="p-3 bg-amber-50 border border-amber-200/90 rounded-2xl flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Development & Demo Environment:</span>
            <p className="text-[11px] text-amber-800 mt-0.5">
              OTP verification is simulated client-side. In production, this requires an SMS gateway
              and cryptographic backend validation. Use demo OTP <strong>123456</strong>.
            </p>
          </div>
        </div>

        {/* Step 1 & 2: Initial screen showing masked contact & Send OTP */}
        {step === 'initial' && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
                <span className="font-semibold text-slate-500 uppercase tracking-wider text-[11px]">
                  Student & Destination
                </span>
                <span className="font-bold text-slate-900">
                  {application.studentName} ({application.studentId})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block font-medium">Leave Category</span>
                  <span className="font-bold text-slate-800">{application.leaveType}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Destination</span>
                  <span className="font-bold text-slate-800">{application.destination}</span>
                </div>
              </div>
            </div>

            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white mx-auto flex items-center justify-center shadow-md shadow-blue-500/20">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Send Verification Code</h4>
                <p className="text-xs text-slate-600 mt-1">
                  We will send a 6-digit one-time passcode (OTP) to your registered guardian phone:
                </p>
                <p className="text-base font-mono font-bold text-blue-700 mt-1.5">
                  +91 {maskedPhone}
                </p>
              </div>
            </div>

            {otpError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                {otpError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSendOtp}
                loading={loading}
                icon={ArrowRight}
                className="shadow-md shadow-blue-600/20"
              >
                Send OTP via SMS
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: OTP entry screen */}
        {step === 'otp_entry' && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-blue-600" />
                <span className="text-slate-600">
                  OTP sent to: <strong className="text-slate-900">+91 {maskedPhone}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStep('initial')}
                className="text-blue-600 hover:text-blue-800 font-semibold"
              >
                Change
              </button>
            </div>

            {demoNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{demoNotice}</span>
              </div>
            )}

            <div>
              <FormInput
                label="Enter 6-Digit Verification OTP"
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value);
                  setOtpError('');
                }}
                maxLength={6}
                placeholder="Enter 6-digit OTP"
                icon={KeyRound}
                error={otpError}
                hint="Enter the 6-digit verification code generated for this request"
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => setStep('initial')}
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-800 font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Request
              </button>

              <button
                type="button"
                disabled={cooldown > 0}
                onClick={handleResendOtp}
                className={`inline-flex items-center gap-1 font-semibold ${
                  cooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-blue-600 hover:underline'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>{cooldown > 0 ? `Resend Code in ${cooldown}s` : 'Resend OTP'}</span>
              </button>
            </div>

            {otpSuccess && (
              <div className="p-3 bg-emerald-100 text-emerald-900 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                OTP Verified! Proceeding to decision...
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleVerifyOtp}
                icon={CheckCircle2}
                disabled={otpSuccess || loading}
              >
                Verify OTP
              </Button>
            </div>
          </div>
        )}

        {/* Step 5: After OTP verified -> Approve or Reject */}
        {step === 'decision' && (
          <div className="space-y-4">
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-900">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <span className="font-bold">Guardian Identity Verified via OTP</span>
                <p className="text-[11px] text-emerald-800">
                  You are authorized as parent/guardian ({parent?.name}) to approve or reject this
                  request.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <Textarea
                label="Guardian Approval Note / Remarks (Optional)"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={2}
                placeholder="e.g. Confirmed with student, travel arrangements are in place."
              />

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Rejection Section
                </h5>
                <p className="text-[11px] text-slate-500">
                  If you do not permit this leave, enter the reason below and select Reject:
                </p>
                <Textarea
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value);
                    setRejectionError('');
                  }}
                  rows={2}
                  placeholder="Provide mandatory non-empty reason for rejection..."
                  error={rejectionError}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <Button variant="danger" icon={ThumbsDown} onClick={handleInitiateReject}>
                Reject Request
              </Button>

              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  variant="success"
                  icon={ThumbsUp}
                  loading={loading}
                  onClick={handleApprove}
                  className="shadow-md shadow-emerald-600/20"
                >
                  Approve Leave Request
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Step 6: Confirmation dialog before submitting rejection */}
        {step === 'confirm_reject' && (
          <div className="space-y-4">
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white mx-auto flex items-center justify-center">
                <XCircle className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-rose-900">Confirm Rejection</h4>
              <p className="text-xs text-rose-800">
                Are you sure you want to reject this leave request? This will close the application
                and immediately notify the student and hostel administration.
              </p>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <span className="font-semibold text-slate-500 uppercase block mb-1">
                Recorded Reason:
              </span>
              <p className="text-slate-900 font-medium italic">"{rejectionReason}"</p>
            </div>

            {otpError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                {otpError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setStep('decision')}>
                Back
              </Button>
              <Button
                variant="danger"
                loading={loading}
                icon={XCircle}
                onClick={handleConfirmReject}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        )}
      </div>
    </BaseModal>
  );
};
