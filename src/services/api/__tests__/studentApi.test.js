import { studentApi } from '../studentApi';
import { leaveApi } from '../leaveApi';

jest.mock('../leaveApi');

describe('studentApi', () => {
  const mockApps = [
    { id: '1', status: 'Pending', leaveType: 'Home Visit', destination: 'Hometown', startDate: '2026-12-01', endDate: '2026-12-05' },
    { id: '2', status: 'Approved', leaveType: 'Medical', destination: 'Hospital', startDate: '2026-11-20', endDate: '2026-11-22' },
  ];

  beforeEach(() => {
    leaveApi.getApplications.mockResolvedValue(mockApps);
  });

  test('getDashboardSummary aggregates correctly', async () => {
    const summary = await studentApi.getDashboardSummary();
    expect(summary.stats.total).toBe(2);
    expect(summary.stats.pending).toBe(1);
    expect(summary.stats.approved).toBe(1);
    expect(summary.stats.rejected).toBe(0);
    expect(summary.stats.active).toBe(1); // only approved counts as active
    expect(summary.recentApplications).toHaveLength(2);
    expect(summary.activeLeave.id).toBe('2');
  });
});

