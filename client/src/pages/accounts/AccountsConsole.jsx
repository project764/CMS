import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { feeApi } from '../../api/services';
import { downloadWithAuth } from '../../api/client';
import { LoadingState, ErrorAlert, PageHeader } from '../../components/CommonUI';

export default function AccountsConsole() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('reports');
  const [offlineInvId, setOfflineInvId] = useState('');
  const [offlineAmount, setOfflineAmount] = useState('');
  const [offlineMode, setOfflineMode] = useState('cash');
  const [offlineRef, setOfflineRef] = useState('');
  const [structCourse, setStructCourse] = useState('B.Tech CS');
  const [structSem, setStructSem] = useState(3);
  const [structTitle, setStructTitle] = useState('Semester Tuition');
  const [structAmount, setStructAmount] = useState(45000);
  const [refundPayId, setRefundPayId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [msg, setMsg] = useState('');

  const { data: colRes, isLoading } = useQuery({ queryKey: ['rep-collection'], queryFn: () => feeApi.collectionReport() });
  const { data: defRes } = useQuery({ queryKey: ['rep-defaulters'], queryFn: () => feeApi.defaultersReport() });
  const { data: recRes } = useQuery({ queryKey: ['rep-reconcile'], queryFn: () => feeApi.reconciliationReport() });
  const { data: invRes } = useQuery({ queryKey: ['all-invoices'], queryFn: () => feeApi.invoices() });
  const { data: payRes } = useQuery({ queryKey: ['all-payments'], queryFn: () => feeApi.payments() });
  const { data: catRes } = useQuery({ queryKey: ['fee-categories'], queryFn: feeApi.categories });
  const { data: structRes } = useQuery({ queryKey: ['fee-structures'], queryFn: feeApi.structures });

  const offlineMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return feeApi.offlinePayment({
        invoiceId: offlineInvId,
        amount: Number(offlineAmount),
        mode: offlineMode,
        referenceNo: offlineRef,
      });
    },
    onSuccess: () => {
      setMsg('Offline payment recorded and receipt issued.');
      setOfflineAmount('');
      setOfflineRef('');
      qc.invalidateQueries();
    },
  });

  const structMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      const catId = catRes?.data?.[0]?._id;
      return feeApi.createStructure({
        course: structCourse,
        semester: Number(structSem),
        academicYear: '2026-27',
        items: [{ category: catId, title: structTitle, amount: Number(structAmount) }],
        dueDate: new Date(Date.now() + 14 * 86400000).toISOString(),
        allowPartPayment: true,
      });
    },
    onSuccess: () => {
      setMsg('Fee structure created.');
      qc.invalidateQueries({ queryKey: ['fee-structures'] });
    },
  });

  const refundMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return feeApi.refund(refundPayId, { amount: Number(refundAmount), reason: refundReason });
    },
    onSuccess: () => {
      setMsg('Refund processed and audit-logged.');
      setRefundAmount('');
      setRefundReason('');
      qc.invalidateQueries();
    },
  });

  if (isLoading) return <LoadingState text="Loading accounts console..." />;

  const col = colRes?.data || {};
  const def = defRes?.data || {};
  const rec = recRes?.data || {};
  const invoices = invRes?.data || [];
  const payments = payRes?.data || [];

  return (
    <div>
      <PageHeader
        title="Accounts & Finance Console"
        subtitle="Manage fee structures, offline receipts, refunds, and daily reconciliation."
      />

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      <ErrorAlert error={offlineMut.error || structMut.error || refundMut.error} />

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="hr-card p-3">
            <div className="text-muted small">Total Collected</div>
            <div className="fs-3 fw-bold text-success">INR {(col.totalCollected || 0).toLocaleString('en-IN')}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="hr-card p-3">
            <div className="text-muted small">Pending Dues</div>
            <div className="fs-3 fw-bold text-danger">INR {(def.totalPending || 0).toLocaleString('en-IN')}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="hr-card p-3">
            <div className="text-muted small">Online Settlement</div>
            <div className="small fw-semibold mt-1">
              Success: {rec.summary?.success || 0} • Pending: {rec.summary?.pending || 0} • Failed: {rec.summary?.failed || 0}
            </div>
          </div>
        </div>
      </div>

      <ul className="nav nav-pills mb-3">
        {[
          { id: 'reports', label: 'Dues & Reports' },
          { id: 'offline', label: 'Offline Payment' },
          { id: 'structures', label: 'Fee Structures' },
          { id: 'refunds', label: 'Refunds' },
        ].map((t) => (
          <li key={t.id} className="nav-item">
            <button type="button" className={`nav-link ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      {tab === 'reports' && (
        <div className="hr-card p-3">
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <h5 className="mb-0">Defaulters & Outstanding Dues</h5>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => downloadWithAuth('/reports/fees/collection?format=csv', 'fee-collection.csv')}
              >
                Export Collection CSV
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => downloadWithAuth('/reports/fees/defaulters?format=csv', 'fee-defaulters.csv')}
              >
                Export Defaulters CSV
              </button>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead>
                <tr><th>Invoice</th><th>Student</th><th>Class</th><th>Balance</th><th>Status</th></tr>
              </thead>
              <tbody>
                {(def.invoices || []).map((i) => (
                  <tr key={i._id}>
                    <td>{i.invoiceNo}</td>
                    <td>{i.student?.user?.name} ({i.student?.rollNo})</td>
                    <td>{i.student?.class?.name}</td>
                    <td className="fw-semibold">INR {i.balance.toLocaleString('en-IN')}</td>
                    <td><span className="badge bg-warning text-dark text-capitalize">{i.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'offline' && (
        <div className="hr-card p-4" style={{ maxWidth: 560 }}>
          <h5 className="mb-3">Record Cash / Cheque / DD Payment</h5>
          <form onSubmit={(e) => offlineMut.mutate(e)}>
            <div className="mb-2">
              <label className="form-label small">Invoice</label>
              <select className="form-select" value={offlineInvId} onChange={(e) => setOfflineInvId(e.target.value)} required>
                <option value="">Select unpaid invoice...</option>
                {invoices
                  .filter((i) => i.balance > 0)
                  .map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.invoiceNo} — {i.student?.user?.name} (Bal: INR {i.balance})
                    </option>
                  ))}
              </select>
            </div>
            <div className="row g-2 mb-2">
              <div className="col-6">
                <label className="form-label small">Amount (INR)</label>
                <input type="number" className="form-control" value={offlineAmount} onChange={(e) => setOfflineAmount(e.target.value)} required />
              </div>
              <div className="col-6">
                <label className="form-label small">Mode</label>
                <select className="form-select" value={offlineMode} onChange={(e) => setOfflineMode(e.target.value)}>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                  <option value="dd">DD</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label small">Reference Number</label>
              <input className="form-control" value={offlineRef} onChange={(e) => setOfflineRef(e.target.value)} placeholder="e.g. CASH-2026-099" />
            </div>
            <button type="submit" className="btn btn-indigo">Record Payment</button>
          </form>
        </div>
      )}

      {tab === 'structures' && (
        <div className="row g-4">
          <div className="col-md-5">
            <div className="hr-card p-3">
              <h6>New Fee Structure</h6>
              <form onSubmit={(e) => structMut.mutate(e)}>
                <input className="form-control mb-2" value={structCourse} onChange={(e) => setStructCourse(e.target.value)} placeholder="Course" required />
                <input type="number" className="form-control mb-2" value={structSem} onChange={(e) => setStructSem(e.target.value)} placeholder="Semester" required />
                <input className="form-control mb-2" value={structTitle} onChange={(e) => setStructTitle(e.target.value)} placeholder="Item Title" required />
                <input type="number" className="form-control mb-3" value={structAmount} onChange={(e) => setStructAmount(e.target.value)} placeholder="Amount" required />
                <button type="submit" className="btn btn-indigo w-100">Save Fee Structure</button>
              </form>
            </div>
          </div>
          <div className="col-md-7">
            <div className="hr-card p-3">
              <h6>Existing Structures</h6>
              {(structRes?.data || []).map((s) => (
                <div key={s._id} className="border-bottom py-2 small">
                  <strong>{s.course} — Sem {s.semester}</strong> ({s.academicYear})
                  <div className="text-muted">
                    {s.items.map((it) => `${it.title}: INR ${it.amount}`).join(' • ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'refunds' && (
        <div className="hr-card p-4" style={{ maxWidth: 560 }}>
          <h5 className="mb-3">Issue Refund</h5>
          <form onSubmit={(e) => refundMut.mutate(e)}>
            <div className="mb-2">
              <label className="form-label small">Successful Payment</label>
              <select className="form-select" value={refundPayId} onChange={(e) => setRefundPayId(e.target.value)} required>
                <option value="">Select payment...</option>
                {payments
                  .filter((p) => p.status === 'success')
                  .map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.student?.user?.name} — INR {p.amount} ({p.mode})
                    </option>
                  ))}
              </select>
            </div>
            <div className="mb-2">
              <label className="form-label small">Refund Amount</label>
              <input type="number" className="form-control" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} required />
            </div>
            <div className="mb-3">
              <label className="form-label small">Reason (Mandatory)</label>
              <input className="form-control" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-coral">Process Refund</button>
          </form>
        </div>
      )}
    </div>
  );
}
