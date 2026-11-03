import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ScanQR } from '../../pages/security/ScanQR';

// Mock hooks
vi.mock('../../context/LeaveContext', () => {
  const applications = [
    {
      id: 'app1',
      leaveToken: 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW', // 43 chars
      studentName: 'John Doe',
      studentId: 'S123',
      hostel: 'A',
      room: '101',
      leaveType: 'Personal',
      destination: 'Home',
      endDate: '2026-12-01',
      expectedReturnTime: '18:00',
      status: 'Approved',
    },
  ];
  return {
    useLeaves: () => ({
      applications,
      fetchApplications: vi.fn(),
    }),
  };
});

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { assignedGate: 'Gate #1 (Main)' } }),
}));

vi.mock('../../services/api/securityApi', () => ({
  securityApi: {
    scanQrPass: vi.fn(),
    // keep validateToken for legacy paths (won't be called)
    validateToken: vi.fn(),
  },
}));

describe('ScanQR component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('records EXIT on valid token', async () => {
    const { securityApi } = require('../../services/api/securityApi');
    securityApi.scanQrPass.mockResolvedValue({
      success: true,
      action: 'EXIT_RECORDED',
      message: 'Exit recorded',
      application: { id: 'app1', status: 'EXIT_RECORDED' },
    });
    render(<ScanQR />);
    const input = screen.getByPlaceholderText(/Enter token/i);
    fireEvent.change(input, { target: { value: 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW' } });
    fireEvent.click(screen.getByRole('button', { name: /Scan/i }));
    await waitFor(() => expect(securityApi.scanQrPass).toHaveBeenCalledTimes(1));
    expect(securityApi.scanQrPass).toHaveBeenCalledWith('AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW', 'Gate #1 (Main)');
    expect(screen.getByText(/EXIT RECORDED/i)).toBeInTheDocument();
  });

  it('preserves token case and trims whitespace', async () => {
    const { securityApi } = require('../../services/api/securityApi');
    securityApi.scanQrPass.mockResolvedValue({
      success: true,
      action: 'EXIT_RECORDED',
      message: 'ok',
      application: {},
    });
    render(<ScanQR />);
    const input = screen.getByPlaceholderText(/Enter token/i);
    fireEvent.change(input, { target: { value: '  AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW  ' } });
    fireEvent.click(screen.getByRole('button', { name: /Scan/i }));
    await waitFor(() => expect(securityApi.scanQrPass).toHaveBeenCalled());
    expect(securityApi.scanQrPass).toHaveBeenCalledWith('AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW', expect.any(String));
  });

  it('records RETURN after Scan Again', async () => {
    const { securityApi } = require('../../services/api/securityApi');
    // First call EXIT
    securityApi.scanQrPass.mockResolvedValueOnce({
      success: true,
      action: 'EXIT_RECORDED',
      message: 'exit',
      application: { id: 'app1', status: 'EXIT_RECORDED' },
    });
    // Second call RETURN
    securityApi.scanQrPass.mockResolvedValueOnce({
      success: true,
      action: 'RETURN_RECORDED',
      message: 'return',
      application: { id: 'app1', status: 'COMPLETED' },
    });
    render(<ScanQR />);
    const input = screen.getByPlaceholderText(/Enter token/i);
    fireEvent.change(input, { target: { value: 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW' } });
    fireEvent.click(screen.getByRole('button', { name: /Scan/i }));
    await waitFor(() => expect(securityApi.scanQrPass).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/EXIT RECORDED/i)).toBeInTheDocument();
    // Click Scan Again (Clear button) then scan again
    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    fireEvent.change(input, { target: { value: 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW' } });
    fireEvent.click(screen.getByRole('button', { name: /Scan/i }));
    await waitFor(() => expect(securityApi.scanQrPass).toHaveBeenCalledTimes(2));
    expect(screen.getByText(/RETURN RECORDED/i)).toBeInTheDocument();
  });

  it('rejects invalid token format without API call', async () => {
    const { securityApi } = require('../../services/api/securityApi');
    render(<ScanQR />);
    const input = screen.getByPlaceholderText(/Enter token/i);
    fireEvent.change(input, { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /Scan/i }));
    await waitFor(() => expect(screen.getByText(/Token format is invalid/i)).toBeInTheDocument());
    expect(securityApi.scanQrPass).not.toHaveBeenCalled();
  });

  it('prevents duplicate submissions while loading', async () => {
    const { securityApi } = require('../../services/api/securityApi');
    const promise = new Promise(() => {}); // never resolves
    securityApi.scanQrPass.mockReturnValue(promise);
    render(<ScanQR />);
    const input = screen.getByPlaceholderText(/Enter token/i);
    fireEvent.change(input, { target: { value: 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW' } });
    const btn = screen.getByRole('button', { name: /Scan/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    await waitFor(() => expect(securityApi.scanQrReq?.).toBeUndefined(), { timeout: 500 }).catch(() => {});
    expect(securityApi.scanQrPass).toHaveBeenCalledTimes(1);
  });

  it('shows backend error and releases lock', async () => {
    const { securityApi } = require('../../services/api/securityApi');
    securityApi.scanQrPass.mockRejectedValue(new Error('Server error'));
    render(<ScanQR />);
    const input = screen.getByPlaceholderText(/Enter token/i);
    fireEvent.change(input, { target: { value: 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvW' } });
    fireEvent.click(screen.getByRole('button', { name: /Scan/i }));
    await waitFor(() => expect(screen.getByText(/Server error/i)).toBeInTheDocument());
    // After error user can retry
    securityApi.scanQrPass.mockResolvedValue({ success: true, action: 'EXIT_RECORDED', message: '', application: {} });
    fireEvent.click(screen.getByRole('button', { name: /Scan/i }));
    await waitFor(() => expect(securityApi.scanQrPass).toHaveBeenCalledTimes(2));
  });
});

