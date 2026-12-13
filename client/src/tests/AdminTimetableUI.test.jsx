import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, test, vi } from 'vitest';
import AdminConsole from '../pages/admin/AdminConsole';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import * as services from '../api/services';

function wrap(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeContext.Provider value={{ theme: 'light', toggleTheme: vi.fn() }}>
        <AuthContext.Provider value={{ user: { _id: 'a1', name: 'Admin', role: 'admin' }, profile: null, loading: false }}>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}

describe('AdminConsole Timetable Editor', () => {
  test('renders Timetable tab, allows editing an existing slot and saving', async () => {
    vi.spyOn(services.adminApi, 'users').mockResolvedValue({ data: [] });
    vi.spyOn(services.adminApi, 'departments').mockResolvedValue({ data: [{ _id: 'd1', name: 'CS' }] });
    vi.spyOn(services.adminApi, 'classes').mockResolvedValue({ data: [{ _id: 'c1', name: 'CS-3A' }] });
    vi.spyOn(services.adminApi, 'subjects').mockResolvedValue({ data: [{ _id: 'sub1', name: 'Operating Systems', code: 'CS302' }] });
    vi.spyOn(services.adminApi, 'teachers').mockResolvedValue({ data: [{ _id: 't1', user: { name: 'Prof. Kulkarni' } }] });
    vi.spyOn(services.adminApi, 'students').mockResolvedValue({ data: [] });
    vi.spyOn(services.adminApi, 'parents').mockResolvedValue({ data: [] });
    vi.spyOn(services.adminApi, 'auditLogs').mockResolvedValue({ data: [] });
    vi.spyOn(services.timetableApi, 'list').mockResolvedValue({
      data: [
        {
          _id: 'tt1',
          class: { _id: 'c1', name: 'CS-3A' },
          subject: { _id: 'sub1', name: 'Operating Systems', code: 'CS302' },
          teacher: { _id: 't1', user: { name: 'Prof. Kulkarni' } },
          dayOfWeek: 1,
          period: 1,
          startTime: '09:00',
          endTime: '10:00',
          room: 'LH-201',
        },
      ],
    });
    const updateSpy = vi.spyOn(services.adminApi, 'updateTimetable').mockResolvedValue({ data: {} });

    wrap(<AdminConsole />);

    await waitFor(() => expect(screen.getByRole('button', { name: /Timetable/i })).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /Timetable/i }));

    await waitFor(() => expect(screen.getByText('LH-201')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /Edit/i }));

    const roomInput = screen.getByLabelText(/Room/i);
    await userEvent.clear(roomInput);
    await userEvent.type(roomInput, 'LH-404');
    await userEvent.click(screen.getByRole('button', { name: /Update Slot/i }));

    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1));
    expect(updateSpy.mock.calls[0][0]).toBe('tt1');
    expect(updateSpy.mock.calls[0][1].room).toBe('LH-404');
  });
});
