import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, test, vi } from 'vitest';
import LibraryCatalogPage from '../pages/library/LibraryCatalogPage';
import FeesPage from '../pages/shared/FeesPage';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import * as services from '../api/services';

function wrap(ui, user = { _id: 'u1', name: 'Aarav', role: 'student' }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeContext.Provider value={{ theme: 'light', toggleTheme: vi.fn() }}>
        <AuthContext.Provider value={{ user, profile: { _id: 's1' }, loading: false }}>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}

describe('Fees & Library UI', () => {
  test('LibraryCatalogPage shows live availability badges for books', async () => {
    vi.spyOn(services.libraryApi, 'categories').mockResolvedValue({
      data: { categories: ['Computer Science'], departments: ['Computer Science'] },
    });
    vi.spyOn(services.libraryApi, 'books').mockResolvedValue({
      data: [
        {
          _id: 'b1',
          title: 'Operating System Concepts',
          authors: ['Silberschatz'],
          category: 'Computer Science',
          availableCopies: 2,
          totalCopies: 3,
          availabilityStatus: 'available',
        },
        {
          _id: 'b2',
          title: 'Introduction to Algorithms',
          authors: ['Cormen'],
          category: 'Computer Science',
          availableCopies: 0,
          totalCopies: 2,
          availabilityStatus: 'all_issued',
          expectedReturnDate: '2026-12-18T00:00:00.000Z',
        },
      ],
      meta: { total: 2, page: 1, limit: 20 },
    });

    wrap(<LibraryCatalogPage />);

    await waitFor(() => expect(screen.getByText('Operating System Concepts')).toBeInTheDocument());
    expect(screen.getByText(/Available: 2 of 3 copies/i)).toBeInTheDocument();
    expect(screen.getByText(/All copies issued/i)).toBeInTheDocument();
  });

  test('FeesPage allows selecting invoice and opening checkout simulator modal', async () => {
    vi.spyOn(services.feeApi, 'invoices').mockResolvedValue({
      data: [
        {
          _id: 'inv1',
          invoiceNo: 'INV-2026-1002',
          student: { _id: 's1', user: { name: 'Aarav' }, rollNo: 'CS24001' },
          totalAmount: 43500,
          balance: 28500,
          dueDate: '2026-12-20T00:00:00.000Z',
          status: 'partial',
          allowPartPayment: true,
          items: [{ title: 'Semester 3 Tuition Fee', amount: 45000, concession: 5000 }],
        },
      ],
    });
    vi.spyOn(services.feeApi, 'payments').mockResolvedValue({ data: [] });
    vi.spyOn(services.feeApi, 'createOrder').mockResolvedValue({
      data: {
        order: { id: 'order_sim_1', amountInr: 28500, gatewayName: 'simulator' },
        payment: { _id: 'pay1', amount: 28500 },
      },
    });

    wrap(<FeesPage />);

    await waitFor(() => expect(screen.getByText('INV-2026-1002')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /Pay Online/i }));

    await waitFor(() => expect(screen.getByText(/CampusOne Gateway Checkout/i)).toBeInTheDocument());
  });
});
