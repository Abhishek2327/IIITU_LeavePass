import { getAuthHeaders } from '../../utils/authHeaders.js';

const API_BASE = '/api/parent';

/** Helper to perform fetch with JWT and JSON handling */
async function request(url, options = {}) {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    const err = new Error(data.message || 'Parent API request failed');
    err.status = response.status;
    throw err;
  }
  return data;
}

export const realParentApi = {
  /**
   * Get the dashboard summary for the authenticated parent.
   * Returns the same shape as the previous mock implementation.
   */
  async getDashboardSummary() {
    const { data } = await request('/dashboard-summary');
    return data;
  },

  /**
   * Approve / reject a leave request after OTP verification.
   */
  async respondToRequest({ applicationId, decision, remarks, otpVerified }) {
    // The backend endpoint expects a POST to /verification-requests/:id/verify-otp
    const { data } = await request(`/verification-requests/${applicationId}/verify-otp`, {
      method: 'POST',
      body: JSON.stringify({ decision, remarks, otpVerified }),
    });
    return data;
  },

  /**
   * Retrieve the OTP for a pending request (optional UI use).
   */
  async getOtp(applicationId) {
    const { data } = await request(`/verification-requests/${applicationId}/otp`);
    return data;
  },

  /**
   * Resend OTP (optional UI use).
   */
  async resendOtp(applicationId) {
    const { data } = await request(`/verification-requests/${applicationId}/resend-otp`, {
      method: 'POST',
    });
    return data;
  },
};

