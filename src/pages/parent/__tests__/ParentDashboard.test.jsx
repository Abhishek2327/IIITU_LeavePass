import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../../../context/AuthContext';
import { NotificationProvider } from '../../../context/NotificationContext';
import { ParentDashboard } from '../ParentDashboard';

// Mock the parentApi
jest.mock('../../../services/api/parentApi', () => ({
  parentApi: {
    getDashboardSummary: jest.fn().mockResolvedValue({
      stats: { total: 0, pendingParent: 0, currentlyOutside: 0, completed: 0 },
      primaryStudent: null,
      parent: { relationship: 'Father' },
      pendingRequests: [],
      recentMovements: [],
    }),
    respondToRequest: jest.fn().mockResolvedValue({ id: 'app123' }),
  },
}));

// Mock useAuth to provide a user
jest.mock('../../../context/AuthContext', () => {
  const original = jest.requireActual('../../../context/AuthContext');
  return {
    ...original,
    useAuth: () => ({ user: { id: 'parent123', name: 'Test Parent' } }),
  };
});

describe('ParentDashboard', () => {
  it('renders without crashing and shows loading initially', async () => {
    render(
      <BrowserRouter>
        <AuthProvider>
          <NotificationProvider>
            <ParentDashboard />
          </NotificationProvider>
        </AuthProvider>
      </BrowserRouter>
    );
    // Loading spinner should be present
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    // Wait for data load
    await waitFor(() => expect(screen.getByText('Parent Portal')).toBeInTheDocument());
    // Verify that stats cards are rendered
    expect(screen.getByText('Total Leave Applications')).toBeInTheDocument();
  });
});

