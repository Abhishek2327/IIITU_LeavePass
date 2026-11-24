import React, { useState, useRef, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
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
  CameraOff,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  DoorOpen,
  KeyRound,
  RotateCcw,
} from 'lucide-react';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const ScanQR = () => {
  const { fetchApplications } = useLeaves();
  const { user } = useAuth();

  const submitLock = useRef(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [tokenInput, setTokenInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('Camera is off. Start camera or enter token manually.');
  const [cameraError, setCameraError] = useState(null);
  const [validationResult, setValidationResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
    setCameraStatus('Camera stopped.');
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleScan = useCallback(
    async (tokenToTest) => {
      const raw = tokenToTest ?? tokenInput;
      const token = raw.trim();
      if (!TOKEN_PATTERN.test(token)) {
        setValidationResult({ status: 'INVALID', message: 'Token format is invalid' });
        return;
      }
      if (submitLock.current) return;
      submitLock.current = true;
      setLoading(true);
      try {
        const result = await securityApi.scanQrPass(token, user?.assignedGate || 'Gate #1 (Main)');
        setValidationResult({
          status: result.action,
          message: result.message,
          application: result.application,
        });
        fetchApplications();
      } catch (err) {
        submitLock.current = false;
        setValidationResult({
          status: 'ERROR',
          message: err.response?.data?.message || err.message,
        });
      } finally {
        setLoading(false);
      }
    },
    [tokenInput, user?.assignedGate, fetchApplications]
  );

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0 && video.videoHeight > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (decoded?.data) {
          const decodedToken = decoded.data.trim();
          setTokenInput(decodedToken);
          stopCamera();
          if (!TOKEN_PATTERN.test(decodedToken)) {
            setValidationResult({ status: 'INVALID', message: 'Token format is invalid' });
            return;
          }
          handleScan(decodedToken);
          return;
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, [handleScan, stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    setValidationResult(null);
    submitLock.current = false;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is not supported in this browser. Please use manual token entry.');
      return;
    }

    setCameraStarting(true);
    setCameraStatus('Requesting camera permission...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setCameraStarting(false);
      setCameraStatus('Camera active — align student QR code inside frame.');
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      setCameraStarting(false);
      setCameraActive(false);
      let msg = 'Unable to access camera. Please use manual token entry.';
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        msg = 'Camera permission denied. Allow camera access in browser settings or use manual token entry.';
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        msg = 'No camera device found on this machine. Please use manual token entry.';
      } else if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
        msg = 'Camera is already in use by another application.';
      } else if (err?.name === 'OverconstrainedError') {
        msg = 'Requested camera constraints are not supported by this device.';
      }
      setCameraError(msg);
      setCameraStatus('Camera unavailable.');
    }
  };

  const handleReset = () => {
    stopCamera();
    setTokenInput('');
    setValidationResult(null);
    setCameraError(null);
    setCameraStatus('Camera is off. Start camera or enter token manually.');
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
        {/* Left side: live camera + manual entry */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-950 rounded-3xl p-6 border-2 border-slate-800 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center min-h-[340px]">
            <div className="w-64 h-64 border-2 border-blue-500/50 rounded-2xl relative flex items-center justify-center overflow-hidden bg-slate-900">
              <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-blue-500 rounded-tl-lg z-10" />
              <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-blue-500 rounded-tr-lg z-10" />
              <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-blue-500 rounded-bl-lg z-10" />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-blue-500 rounded-br-lg z-10" />

              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              <canvas ref={canvasRef} className="hidden" />

              {cameraActive && (
                <div className="absolute left-2 right-2 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_15px_#3b82f6] animate-scan pointer-events-none z-10" />
              )}

              {!cameraActive && (
                <div className="text-center text-slate-400 text-xs flex flex-col items-center gap-2 p-4">
                  <Camera className="w-8 h-8 text-slate-500" />
                  <span>{cameraStarting ? 'Starting camera...' : 'Align student QR code inside camera frame'}</span>
                </div>
              )}
            </div>

            <p className="mt-3 text-xs text-slate-400 text-center">{cameraStatus}</p>

            {cameraError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-950/70 border border-rose-700/60 text-xs text-rose-200 max-w-md text-center">
                {cameraError}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 z-10">
              {!cameraActive ? (
                <Button
                  variant="primary"
                  icon={Camera}
                  onClick={startCamera}
                  loading={cameraStarting}
                  disabled={loading || cameraStarting}
                  className="bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/20 px-5"
                >
                  Start Camera
                </Button>
              ) : (
                <Button
                  variant="danger"
                  icon={CameraOff}
                  onClick={stopCamera}
                  disabled={loading}
                  className="px-5"
                >
                  Stop Camera
                </Button>
              )}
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
                  placeholder="Paste 43-character Base64URL QR token"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  className="font-mono"
                />
              </div>
              <Button type="submit" variant="primary" loading={loading} disabled={loading}>
                Scan
              </Button>
            </form>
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
                        Gate: {validationResult.application.gate}
                      </p>
                    </div>
                  </div>

                  {/* Action summary */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">Application:</span><strong className="text-slate-800">{validationResult.application.id}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-400">Current Status:</span><strong className="text-slate-800">{validationResult.application.status}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-400">Recorded At:</span><strong className="text-slate-800">{formatDate(validationResult.application.recordedAt)}</strong></div>
                  </div>

                  {/* Action details */}
                  {validationResult.status === 'EXIT_RECORDED' && (
                    <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-200 text-center">
                      <DoorOpen className="w-8 h-8 text-indigo-600 mx-auto mb-1" />
                      <p className="text-sm font-bold text-indigo-900">Student Departed Campus</p>
                      <p className="text-xs text-indigo-700 mt-1">
                        Exit logged at {formatDateTime(validationResult.application.recordedAt || new Date().toISOString())}
                      </p>
                    </div>
                  )}
                  {validationResult.status === 'RETURN_RECORDED' && (
                    <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 text-center">
                      <DoorOpen className="w-8 h-8 text-blue-600 mx-auto mb-1" />
                      <p className="text-sm font-bold text-blue-900">Student Returned Campus</p>
                      <p className="text-xs text-blue-700 mt-1">
                        Return logged at {formatDateTime(validationResult.application.recordedAt || new Date().toISOString())}
                      </p>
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
              <p className="text-xs text-slate-400 max-w-xs mt-1">Start the camera to scan a student QR pass or paste the 43-character token manually.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
