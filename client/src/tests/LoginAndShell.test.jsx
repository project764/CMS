import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, test, vi } from 'vitest';
import LoginPage from '../pages/auth/LoginPage';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import AppLayout from '../components/AppLayout';

function renderWithProviders(ui, { authValue = {}, route = '/' } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const defaultAuth = {
    user: null,
    profile: null,
    loading: false,
    login: vi.fn(),
    logout: vi.fn(),
    ...authValue,
  };
  const defaultTheme = { theme: 'light', toggleTheme: vi.fn() };

  return render(
    <QueryClientProvider client={qc}>
      <ThemeContext.Provider value={defaultTheme}>
        <AuthContext.Provider value={defaultAuth}>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}

describe('LoginPage & Role-Based Shell', () => {
  test('renders email/password form and 6-role demo quick-login buttons', async () => {
    const loginMock = vi.fn().mockResolvedValue({});
    renderWithProviders(<LoginPage />, { authValue: { login: loginMock } });

    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /student/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /teacher/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /parent/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /librarian/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /accounts/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /admin/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /librarian/i }));
    expect(loginMock).toHaveBeenCalledWith('librarian@campusone.edu', 'Password@123');
  });

  test('AppLayout renders only role-permitted navigation items', () => {
    renderWithProviders(
      <AppLayout title="Home">
        <div>Main content</div>
      </AppLayout>,
      {
        authValue: {
          user: { _id: '1', name: 'Kavita Joshi', email: 'librarian@campusone.edu', role: 'librarian' },
        },
      }
    );

    expect(screen.getByText(/Circulation Desk/i)).toBeInTheDocument();
    expect(screen.queryByText(/Fee Structures/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Take Attendance/i)).not.toBeInTheDocument();
  });
});
