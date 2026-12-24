import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, test, vi } from 'vitest';
import AccountsConsole from '../pages/accounts/AccountsConsole';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import * as services from '../api/services';

function wrap(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeContext.Provider value={{ theme: 'light', toggleTheme: vi.fn() }}>
        <AuthContext.Provider value={{ user: { _id: 'acc1', name: 'Suresh', role: 'accounts' }, profile: null, loading: false }}>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}

describe('AccountsConsole Student Fee Records & Edit', () => {
  test('displays newly added student and allows editing their fee invoice', async () => {
    vi.spyOn(services.feeApi, 'collectionReport').mockResolvedValue({ data: { totalCollected: 0, count: 0 } });
    vi.spyOn(services.feeApi, 'defaultersReport').mockResolvedValue({ data: { totalPending: 45000, invoices: [] } });
    vi.spyOn(services.feeApi, 'reconciliationReport').mockResolvedValue({ data: { summary: {} } });
    vi.spyOn(services.feeApi, 'categories').mockResolvedValue({ data: [{ _id: 'cat1', name: 'Tuition Fee' }] });
    vi.spyOn(services.feeApi, 'structures').mockResolvedValue({ data: [] });
    vi.spyOn(services.feeApi, 'payments').mockResolvedValue({ data: [] });
    vi.spyOn(services.feeApi, 'students').mockResolvedValue({
      data: [
        {
          _id: 'stu_new',
          rollNo: 'CS24099',
          user: { name: 'Neha Verma', email: 'neha@campusone.edu' },
          class: { name: 'CS-3A' },
          semester: 3,
        },
      ],
    });
    vi.spyOn(services.feeApi, 'invoices').mockResolvedValue({
      data: [
        {
          _id: 'inv_new',
          invoiceNo: 'INV-2026-9001',
          student: { _id: 'stu_new', rollNo: 'CS24099', user: { name: 'Neha Verma' } },
          items: [{ title: 'Semester 3 Tuition Fee', amount: 45000, concession: 0 }],
          subtotal: 45000,
          discount: 0,
          fine: 0,
          totalAmount: 45000,
          amountPaid: 0,
          balance: 45000,
          dueDate: '2026-12-30T00:00:00.000Z',
          status: 'unpaid',
          allowPartPayment: true,
        },
      ],
    });
    const adjustSpy = vi.spyOn(services.feeApi, 'adjustInvoice').mockResolvedValue({ data: {} });

    wrap(<AccountsConsole />);

    await waitFor(() => expect(screen.getByRole('button', { name: /Student Fee Records/i })).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /Student Fee Records/i }));

    await waitFor(() => expect(screen.getByText('INV-2026-9001')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /Edit Fee/i }));

    const discountInput = screen.getByLabelText(/Discount/i);
    await userEvent.clear(discountInput);
    await userEvent.type(discountInput, '5000');

    const reasonInput = screen.getByLabelText(/Adjustment Reason/i);
    await userEvent.type(reasonInput, 'Sports scholarship');

    await userEvent.click(screen.getByRole('button', { name: /Save Fee Changes/i }));

    await waitFor(() => expect(adjustSpy).toHaveBeenCalledTimes(1));
    expect(adjustSpy.mock.calls[0][0]).toBe('inv_new');
    expect(adjustSpy.mock.calls[0][1].discount).toBe(5000);
    expect(adjustSpy.mock.calls[0][1].reason).toBe('Sports scholarship');
  });
});
