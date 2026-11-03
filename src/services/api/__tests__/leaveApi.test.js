import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { leaveApi } from '../leaveApi';

const mock = new MockAdapter(axios);

afterEach(() => {
  mock.reset();
});

describe('leaveApi', () => {
  test('getApplications returns data on success', async () => {
    const apps = [{ id: '1', status: 'Pending' }];
    mock.onGet('/leaves').reply(200, { success: true, data: apps });
    const data = await leaveApi.getApplications();
    expect(data).toEqual(apps);
  });

  test('getApplications throws on backend error', async () => {
    mock.onGet('/leaves').reply(500, { success: false, message: 'Server error' });
    await expect(leaveApi.getApplications()).rejects.toThrow('Server error');
  });

  test('getApplicationById returns application', async () => {
    const app = { id: '1', status: 'Approved' };
    mock.onGet('/leaves/1').reply(200, { success: true, data: app });
    const data = await leaveApi.getApplicationById('1');
    expect(data).toEqual(app);
  });

  test('createLeaveApplication sends payload and returns created', async () => {
    const payload = { leaveType: 'Home Visit', startDate: '2026-11-10', endDate: '2026-11-12' };
    const created = { id: '2', ...payload };
    mock.onPost('/leaves', payload).reply(201, { success: true, data: created });
    const data = await leaveApi.createLeaveApplication(payload);
    expect(data).toEqual(created);
  });
});

