import React, { useState, useRef } from 'react';
import { useLeaves } from '../../context/LeaveContext';
import { useAuth } from '../../context/AuthContext';
import { securityApi } from '../../services/api/securityApi';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/common/Button';
import { FormInput } from '../../components/forms/FormInput';
import { formatDate, formatDateTime } from '../../utils/helpers';
import {
  ScanLine,
  Camera,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  DoorOpen,
  KeyRound,
  RotateCcw,
} from 'lucide-react';

export const ScanQR = () => {
  const { applications, fetchApplications } = useLeaves();
  const { user } = useAuth();
  const submitLock = useRef(false);

  const [tokenInput, setTokenInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [validationResult, setValidationResult] = useState(null);
  const [loading, setLoading] = useState(false);

  // Quick sample tokens – kept for UI convenience (still from mock data)
  const sampleTokens = applications
    .filter((a) => a.leaveToken)
    .slice(0, 4)
    .map((a) => ({ token: a.leaveToken, name: a.studentName }));

  const handleScan = async (tokenToTest) => {
    const raw = tokenToTest ?? tokenInput;
    const token = raw.trim();
    const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
    if (!tokenPattern.test(token)) {
      setValidationResult({ status: 'INVALID', message: 'Token format is invalid' });
      return;
    }
    if (submitLock.current) return;
    submitLock.current = true;
    setLoading(true);
    setIsScanning(false);
    try {
      const result = await securityApi.scanQrPass(token, user?.assignedGate || 'Gate #1 (Main)');
      // Expected backend shape: { success, action, message, application }
      setValidationResult({
        status: result.action, // e.g., 'EXIT_RECORDED' or 'RETURN_RECORDED'
        message: result.message,
        application: result.application,
      });
      // Refresh dashboard data
      fetchApplications();
    } catch (err) {
      setValidationResult({
        status: 'ERROR',
        message: err.response?.data?.message || err.message,
      });
    } finally {
      setLoading(false);
      // Release lock only on error to allow retry
      if (validationResult?.status === 'ERROR') submitLock.current = false;
    }
  };

  const handleSimulateScan = () => {
    setIsScanning(true);
    setValidationResult(null);
    const target = applications.find((a) => a.status === 'Approved') || applications[0];
    const tokenToScan = target?.leaveToken || 'LP-2026-8921';
    setTimeout(() => {
      setTokenInput(tokenToScan);
      handleScan(tokenToScan);
    }, 1200);
  };

  const handleReset = () => {
    setTokenInput('');
    setValidationResult(null);
    submitLock.current = false;
  };

  const renderBadge = (status) => {
    switch (status) {
      case 'EXIT_RECORDED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-300">
            <CheckCircle2 className="w-4 h-4 text-indigo-600" />
            EXIT RECORDED
          </span>
        );
      case 'RETURN_RECORDED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-300">
            <AlertTriangle className="w-4 h-4 text-blue-600" />
            RETURN RECORDED
          </span>
        );
      case 'INVALID':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-300">
            <XCircle className="w-4 h-4 text-rose-600" />
            INVALID TOKEN
          </span>
        );
      case 'ERROR':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-300">
            <XCircle className="w-4 h-4 text-rose-600" />
            {validationResult?.message || 'Error'}
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="Gate Optical QR & Token Scanner"
        subtitle="Tablet-optimized security verification terminal for campus departure"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left side: simulated camera + manual entry */}
        <div className="lg:col-span-7 space-y-4">
          {/* Simulated camera viewport */}
          <div className="bg-slate-950 rounded-3xl p-6 border-2 border-slate-800 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center min-h-[320px]">
            <div className="w-64 h-64 border-2 border-blue-500/50 rounded-2xl relative flex items-center justify-center p-4">
              <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-blue-500 rounded-tl-lg" />
              <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-blue-500 rounded-tr-lg" />
              <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-blue-500 rounded-bl-lg" />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-blue-500 rounded-br-lg" />

              {isScanning ? (
                <>
                  <div className="absolute left-2 right-2 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_15px_#3b82f6] animate-scan" />
                  <div className="text-center text-blue-400 text-xs font-mono animate-pulse">Scanning optical QR code...</div>
                </>
              ) : (
                <div className="text-center text-slate-500 text-xs flex flex-col items-center gap-2">
                  <Camera className="w-8 h-8 text-slate-600" />
                  <span>Align student QR code inside camera frame</span>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 z-10">
              <Button
                variant="primary"
                icon={ScanLine}
                onClick={handleSimulateScan}
                loading={isScanning}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/20 px-5"
              >
                Scan Pass via Camera
              </Button>
              <Button
                variant="secondary"
                className="bg-slate-800 text-slate-300 hover:text-white border-slate-700"
                icon={RotateCcw}
                onClick={handleReset}
                disabled={loading}
              >
                Clear
              </Button>
            </div>
          </div>

          {/* Manual token input */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-card">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600" /> Manual Token / QR Code Entry
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleScan();
              }}
              className="flex gap-3"
            >
              <div className="flex-1">
                <FormInput
                  name="token"
                  placeholder="Enter token (e.g., LP-2026-8921)"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  className="font-mono"
                />
              </div>
              <Button type="submit" variant="primary" loading={loading} disabled={loading}>
                Scan
              </Button>
            </form>

            {/* Quick test buttons */}
            <div className="mt-4 pt-3 border-t border-slate-100">
              <span className="text-[11px] font-semibold text-slate-400 block mb-2">Quick Test Sample Tokens:</span>
              <div className="flex flex-wrap gap-2">
                {sampleTokens.map((st) => (
                  <button
                    key={st.token}
                    type="button"
                    onClick={() => {
                      setTokenInput(st.token);
                      handleScan(st.token);
                    }}
                    className="text-xs px-2.5 py-1 rounded-lg font-mono bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 transition-colors"
                  >
                    {st.token} ({st.name.split(' ')[0]})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setTokenInput('LP-INVALID-999');
                    handleScan('LP-INVALID-999');
                  }}
                  className="text-xs px-2.5 py-1 rounded-lg font-mono bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors"
                >
                  Test Invalid Token
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right side: result card */}
        <div className="lg:col-span-5">
          {validationResult ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Verification Status</span>
                {renderBadge(validationResult.status)}
              </div>
              {validationResult.application ? (
                <div className="space-y-4">
                  {/* Student Identity */}
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold font-display text-lg shadow-md">
                      {validationResult.application.studentName?.[0]}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {validationResult.application.studentName}
                      </h3>
                      <p className="text-xs font-mono text-blue-600 font-semibold">
                        {validationResult.application.studentId}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {validationResult.application.hostel} • Room {validationResult.application.room}
                      </p>
                    </div>
                  </div>

                  {/* Travel Spec */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">Category:</span><strong className="text-slate-800">{validationResult.application.leaveType}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-400">Destination:</span><strong className="text-slate-800">{validationResult.application.destination}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-400">Expected Return:</span><strong className="text-slate-800">{formatDate(validationResult.application.endDate)} {validationResult.application.expectedReturnTime}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-400">Current Status:</span><strong className="text-slate-800">{validationResult.application.status}</strong></div>
                  </div>

                  {/* Action details */}
                  {validationResult.status === 'EXIT_RECORDED' && (
                    <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-200 text-center">
                      <DoorOpen className="w-8 h-8 text-indigo-600 mx-auto mb-1" />
                      <p className="text-sm font-bold text-indigo-900">Student Departed Campus</p>
                      <p className="text-xs text-indigo-700 mt-1">Exit logged at {formatDateTime(new Date().toISOString())}</p>
                    </div>
                  )}
                  {validationResult.status === 'RETURN_RECORDED' && (
                    <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 text-center">
                      <DoorOpen className="w-8 h-8 text-blue-600 mx-auto mb-1" />
                      <p className="text-sm font-bold text-blue-900">Student Returned Campus</p>
                      <p className="text-xs text-blue-700 mt-1">Return logged at {formatDateTime(new Date().toISOString())}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-8 text-center space-y-2">
                  <XCircle className="w-10 h-10 text-rose-500 mx-auto" />
                  <h4 className="text-base font-bold text-slate-800">Scan Rejected</h4>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">{validationResult.message}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-8 text-center h-full flex flex-col items-center justify-center min-h-[300px]">
              <ScanLine className="w-10 h-10 text-slate-300 mb-3" />
              <h4 className="text-sm font-bold text-slate-700">Waiting for Pass</h4>
              <p className="text-xs text-slate-400 max-w-xs mt-1">Scan student's phone screen or enter token to view real-time student credentials and authorization.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
