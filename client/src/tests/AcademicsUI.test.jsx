import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, test, vi } from 'vitest';
import TeacherAttendance from '../pages/teacher/TeacherAttendance';
import ParentHome from '../pages/parent/ParentHome';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import * as services from '../api/services';

function wrap(ui, user = { _id: 'u1', name: 'Prof', role: 'teacher' }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeContext.Provider value={{ theme: 'light', toggleTheme: vi.fn() }}>
        <AuthContext.Provider value={{ user, profile: null, loading: false }}>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}

describe('Academic UI Pages', () => {
  test('TeacherAttendance loads roster defaulted to present and submits', async () => {
    vi.spyOn(services.attendanceApi, 'teacherCourses').mockResolvedValue({
      data: [
        {
          _id: 'ca1',
          class: { _id: 'c1', name: 'CS-3A' },
          subject: { _id: 'sub1', name: 'Operating Systems', code: 'CS302' },
        },
      ],
    });
    vi.spyOn(services.attendanceApi, 'newRoster').mockResolvedValue({
      data: {
        students: [
          { _id: 's1', rollNo: 'CS24001', user: { name: 'Aarav Sharma' } },
          { _id: 's2', rollNo: 'CS24002', user: { name: 'Diya Patel' } },
        ],
        existingSession: null,
      },
    });
    const submitSpy = vi.spyOn(services.attendanceApi, 'submitSession').mockResolvedValue({ data: {} });

    wrap(<TeacherAttendance />);

    await waitFor(() => expect(screen.getByText('Aarav Sharma')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /Submit Attendance/i }));

    await waitFor(() => expect(submitSpy).toHaveBeenCalledTimes(1));
    expect(submitSpy.mock.calls[0][0].records[0].status).toBe('present');
  });

  test('ParentHome renders child switcher and switches between linked children', async () => {
    vi.spyOn(services.dashboardApi, 'parent').mockImplementation(async (studentId) => ({
      data: {
        children: [
          { _id: 's1', rollNo: 'CS24001', user: { name: 'Aarav Sharma' }, class: { name: 'CS-3A' } },
          { _id: 's3', rollNo: 'CS23010', user: { name: 'Rohan Verma' }, class: { name: 'CS-5A' } },
        ],
        selectedSummary: {
          child: {
            _id: studentId || 's1',
            rollNo: studentId === 's3' ? 'CS23010' : 'CS24001',
            user: { name: studentId === 's3' ? 'Rohan Verma' : 'Aarav Sharma' },
          },
          attendance: { overallPercent: studentId === 's3' ? 92 : 85, threshold: 75, belowThreshold: false },
          reportCard: { overallAverage: 88, overallGrade: 'A', subjectResults: [] },
          totalDueFees: studentId === 's3' ? 45000 : 31100,
          activeLoansCount: 1,
        },
        announcements: [],
      },
    }));

    wrap(<ParentHome />, { _id: 'p1', name: 'Vikram Sharma', role: 'parent' });

    await waitFor(() => expect(screen.getByText(/Aarav Sharma/i)).toBeInTheDocument());
    const select = screen.getByLabelText(/Select Child/i);
    await userEvent.selectOptions(select, 's3');

    await waitFor(() => expect(screen.getByText(/92%/)).toBeInTheDocument());
  });
});
