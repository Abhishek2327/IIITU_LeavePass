// @ts-nocheck
import { renderHook, act } from '@testing-library/react-hooks';
import { useQrPass } from '../../hooks/useQrPass';
import { studentApi } from '../../services/api/studentApi';

jest.mock('../../services/api/studentApi');

/** Helper to create a deferred promise */
function defer() {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useQrPass switch and fetch disabled behavior', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('application switching ignores stale request', async () => {
    const deferA = defer();
    const deferB = defer();
    // mock implementation returns different promises based on call order
    studentApi.getQrPass
      .mockReturnValueOnce(deferA.promise) // first call for appA
      .mockReturnValueOnce(deferB.promise); // second call for appB

    const { result, rerender, waitFor } = renderHook(
      ({ id, enabled }) => useQrPass(id, enabled),
      {
        initialProps: { id: 'appA', enabled: true },
      }
    );

    // At this point request for appA is pending
    expect(result.current.loading).toBe(true);
    expect(result.current.qrToken).toBeNull();

    // Switch to appB
    rerender({ id: 'appB', enabled: true });

    // Resolve B first
    await act(async () => {
      deferB.resolve({ data: { token: 'tokenB', expiresAt: new Date(Date.now() + 60000).toISOString() } });
    });

    // Wait for tokenB to appear
    await waitFor(() => result.current.qrToken === 'tokenB');
    expect(result.current.qrToken).toBe('tokenB');
    expect(result.current.loading).toBe(false);

    // Now resolve the stale request A
    await act(async () => {
      deferA.resolve({ data: { token: 'tokenA', expiresAt: new Date(Date.now() + 60000).toISOString() } });
    });

    // Ensure tokenA did not overwrite tokenB
    expect(result.current.qrToken).toBe('tokenB');
  });

  test('disabling fetch while request pending clears loading and ignores response', async () => {
    const defer = defer();
    studentApi.getQrPass.mockReturnValueOnce(defer.promise);

    const { result, rerender, waitFor } = renderHook(
      ({ id, enabled }) => useQrPass(id, enabled),
      { initialProps: { id: 'appA', enabled: true } }
    );

    expect(result.current.loading).toBe(true);

    // disable fetch
    rerender({ id: 'appA', enabled: false });
    // loading should become false and token stay null
    await waitFor(() => result.current.loading === false);
    expect(result.current.qrToken).toBeNull();

    // resolve the original request
    await act(async () => {
      defer.resolve({ data: { token: 'tokenA', expiresAt: new Date(Date.now() + 60000).toISOString() } });
    });
    // Ensure still no token and not loading
    expect(result.current.qrToken).toBeNull();
    expect(result.current.loading).toBe(false);
  });
});

