import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { feeApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';
import CheckoutModal from '../../components/CheckoutModal';

export default function FeesPage() {
  const qc = useQueryClient();
  const [customAmounts, setCustomAmounts] = useState({});
  const [activeOrder, setActiveOrder] = useState(null);
  const [banner, setBanner] = useState(null);
  const [payError, setPayError] = useState(null);

  const { data: invRes, isLoading, error } = useQuery({
    queryKey: ['fee-invoices'],
    queryFn: () => feeApi.invoices(),
  });

  const { data: payRes } = useQuery({
    queryKey: ['fee-payments'],
    queryFn: () => feeApi.payments(),
  });

  const startCheckout = async (inv) => {
    setPayError(null);
    setBanner(null);
    try {
      const amount = customAmounts[inv._id] ? Number(customAmounts[inv._id]) : inv.balance;
      const res = await feeApi.createOrder({
        invoices: [{ invoiceId: inv._id, amount }],
        idempotencyKey: `ui_${inv._id}_${Date.now()}`,
      });
      setActiveOrder(res.data);
    } catch (err) {
      setPayError(err);
    }
  };

  const handleDownloadReceipt = async (paymentId, receiptNo) => {
    const res = await feeApi.downloadReceiptBlob(paymentId);
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receiptNo || 'receipt'}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <LoadingState text="Loading fee invoices..." />;
  if (error) return <ErrorAlert error={error} />;

  const invoices = invRes?.data || [];
  const payments = payRes?.data || [];

  return (
    <div>
      <PageHeader title="Fees & Payments" subtitle="View fee schedule, pay online, and download PDF receipts." />

      {banner && <div className={`alert alert-${banner.variant}`}>{banner.text}</div>}
      <ErrorAlert error={payError} />

      <div className="hr-card p-3 mb-4">
        <h5 className="mb-3">Fee Invoices</h5>
        {invoices.length === 0 ? (
          <EmptyState icon="bi-receipt" title="No invoices found" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Student</th>
                  <th>Particulars</th>
                  <th>Balance</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const payable = ['unpaid', 'partial', 'overdue'].includes(inv.status) && inv.balance > 0;
                  return (
                    <tr key={inv._id}>
                      <td className="fw-semibold">{inv.invoiceNo}</td>
                      <td className="small">{inv.student?.user?.name || inv.student?.rollNo}</td>
                      <td className="small">
                        {(inv.items || []).map((i) => i.title).join(', ')}
                      </td>
                      <td className="fw-semibold">INR {inv.balance.toLocaleString('en-IN')}</td>
                      <td className="small">{new Date(inv.dueDate).toLocaleDateString()}</td>
                      <td>
                        <span
                          className={`badge text-capitalize ${
                            inv.status === 'paid'
                              ? 'bg-success'
                              : inv.status === 'overdue'
                              ? 'bg-danger'
                              : inv.status === 'partial'
                              ? 'bg-warning text-dark'
                              : 'badge-indigo'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td>
                        {payable ? (
                          <div className="d-flex gap-1 align-items-center">
                            {inv.allowPartPayment && (
                              <input
                                type="number"
                                className="form-control form-control-sm"
                                style={{ width: 95 }}
                                min={1}
                                max={inv.balance}
                                placeholder={String(inv.balance)}
                                value={customAmounts[inv._id] ?? ''}
                                onChange={(e) => setCustomAmounts((p) => ({ ...p, [inv._id]: e.target.value }))}
                              />
                            )}
                            <button
                              type="button"
                              className="btn btn-indigo btn-sm text-nowrap"
                              onClick={() => startCheckout(inv)}
                            >
                              Pay Online
                            </button>
                          </div>
                        ) : (
                          <span className="text-muted small">Settled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="hr-card p-3">
        <h5 className="mb-3">Payment History</h5>
        {payments.length === 0 ? (
          <EmptyState icon="bi-clock-history" title="No payments yet" />
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Student</th>
                  <th>Amount</th>
                  <th>Mode</th>
                  <th>Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td className="small">{new Date(p.paidAt || p.createdAt).toLocaleDateString()}</td>
                    <td className="small">{p.student?.user?.name}</td>
                    <td className="fw-semibold">INR {p.amount.toLocaleString('en-IN')}</td>
                    <td className="text-uppercase small">{p.mode}</td>
                    <td>
                      <span
                        className={`badge text-capitalize ${
                          p.status === 'success' ? 'bg-success' : p.status === 'failed' ? 'bg-danger' : 'bg-warning text-dark'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td>
                      {p.receipt ? (
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => handleDownloadReceipt(p._id, p.receipt?.receiptNo)}
                        >
                          <i className="bi bi-file-earmark-pdf me-1" /> PDF
                        </button>
                      ) : (
                        <span className="text-muted small">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CheckoutModal
        orderData={activeOrder}
        onClose={() => setActiveOrder(null)}
        onCompleted={(outcome) => {
          setActiveOrder(null);
          qc.invalidateQueries({ queryKey: ['fee-invoices'] });
          qc.invalidateQueries({ queryKey: ['fee-payments'] });
          setBanner(
            outcome === 'success'
              ? { variant: 'success', text: 'Payment confirmed! Receipt generated and ready to download.' }
              : outcome === 'pending'
              ? { variant: 'warning', text: 'Payment is pending confirmation and will auto-reconcile shortly.' }
              : { variant: 'danger', text: 'Payment failed. You can retry anytime.' }
          );
        }}
      />
    </div>
  );
}
