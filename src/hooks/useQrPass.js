import { useEffect, useRef, useState } from 'react';
import { studentApi } from '../services/api/studentApi';

/**
 * Hook to fetch a QR pass token for a leave application.
 *
 * @param {string} applicationId - Leave application identifier.
 * @param {boolean} fetchEnabled - Whether the request should be performed.
 * @returns {{qrToken:string|null, expiresAt:string|null, loading:boolean, error:any, isExpired:boolean, retry:()=>void}}
 */
export const useQrPass = (applicationId, fetchEnabled) => {
  const [qrToken, setQrToken] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isExpired, setIsExpired] = useState(false);

  const requestIdRef = useRef(0);
  const timeoutRef = useRef(null);

  const clearTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const scheduleExpiry = (expiry) => {
    clearTimer();
    if (!expiry) return;
    const delay = new Date(expiry).getTime() - Date.now();
    if (delay <= 0) {
      setQrToken(null);
      setIsExpired(true);
      return;
    }
    timeoutRef.current = setTimeout(() => {
      setQrToken(null);
      setIsExpired(true);
    }, delay);
  };

  const fetchQrPass = async (currentRequestId) => {
    setLoading(true);
    setError(null);
    try {
      const res = await studentApi.getQrPass(applicationId);
      // Guard against stale responses
      if (requestIdRef.current !== currentRequestId) return;
      const token = res?.token ?? res?.data?.token ?? null;
      const expiry = res?.expiresAt ?? res?.data?.expiresAt ?? null;
      setQrToken(token);
      setExpiresAt(expiry);
      setIsExpired(false);
      scheduleExpiry(expiry);
    } catch (err) {
      if (requestIdRef.current !== currentRequestId) return;
      setError(err);
      setQrToken(null);
      setExpiresAt(null);
    } finally {
      if (requestIdRef.current === currentRequestId) {
        setLoading(false);
      }
    }
  };

  // Effect: trigger fetch on id / enabled change
  useEffect(() => {
    // Increment request id to invalidate previous requests
    requestIdRef.current += 1;
    const currentId = requestIdRef.current;

    // Reset state for new request
    setQrToken(null);
    setExpiresAt(null);
    setIsExpired(false);
    clearTimer();
    if (fetchEnabled && applicationId) {
      fetchQrPass(currentId);
    } else {
      // No fetch – ensure loading false
      setLoading(false);
    }
    // Cleanup on unmount / id change handled by next effect iteration
    return () => {};
  }, [applicationId, fetchEnabled]);

  // Retry function – forces a fresh request and invalidates old ones
  const retry = () => {
    requestIdRef.current += 1;
    const currentId = requestIdRef.current;
    setQrToken(null);
    setExpiresAt(null);
    setIsExpired(false);
    clearTimer();
    if (fetchEnabled && applicationId) {
      fetchQrPass(currentId);
    }
  };

  // Cleanup timer on component unmount
  useEffect(() => {
    return () => {
      clearTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { qrToken, expiresAt, loading, error, isExpired, retry };
};

