import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { feeApi } from '../../api/services';
import { downloadWithAuth } from '../../api/client';
import { LoadingState, ErrorAlert, PageHeader, DrawerModal } from '../../components/CommonUI';

export default function AccountsConsole() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('reports');
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // Create invoice state
  const [newInvStudentId, setNewInvStudentId] = useState('');
  const [newInvTitle, setNewInvTitle] = useState('Semester Tuition Fee');
  const [newInvAmount, setNewInvAmount] = useState(45000);
  const [newInvCategoryId, setNewInvCategoryId] = useState('');
  const [newInvAllowPart, setNewInvAllowPart] = useState(true);

  // Edit invoice drawer state
  const [editingInv, setEditingInv] = useState(null);
  const [editSubtotal, setEditSubtotal] = useState(0);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editFine, setEditFine] = useState(0);
  const [editDueDate, setEditDueDate] = useState('');
  const [editStatus, setEditStatus] = useState('unpaid');
  const [editAllowPart, setEditAllowPart] = useState(true);
  const [editReason, setEditReason] = useState('');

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
  const { data: studentsRes } = useQuery({ queryKey: ['fee-students'], queryFn: feeApi.students });
  const { data: invRes } = useQuery({ queryKey: ['all-invoices'], queryFn: () => feeApi.invoices() });
  const { data: payRes } = useQuery({ queryKey: ['all-payments'], queryFn: () => feeApi.payments() });
  const { data: catRes } = useQuery({ queryKey: ['fee-categories'], queryFn: feeApi.categories });
  const { data: structRes } = useQuery({ queryKey: ['fee-structures'], queryFn: feeApi.structures });

  const createInvMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      const sId = newInvStudentId || selectedStudentId || studentsRes?.data?.[0]?._id;
      const cId = newInvCategoryId || catRes?.data?.[0]?._id;
      return feeApi.createSingleInvoice({
        studentId: sId,
        categoryId: cId,
        title: newInvTitle,
        amount: Number(newInvAmount),
        allowPartPayment: newInvAllowPart,
      });
    },
    onSuccess: () => {
      setMsg('Fee invoice created for student.');
      qc.invalidateQueries();
    },
  });

  const adjustMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return feeApi.adjustInvoice(editingInv._id, {
        subtotal: Number(editSubtotal),
        discount: Number(editDiscount),
        fine: Number(editFine),
        dueDate: editDueDate || undefined,
        status: editStatus,
        allowPartPayment: editAllowPart,
        reason: editReason,
      });
    },
    onSuccess: () => {
      setMsg('Student fee record updated and audit-logged.');
      setEditingInv(null);
      setEditReason('');
      qc.invalidateQueries();
    },
  });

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

  const openEditModal = (inv) => {
    setEditingInv(inv);
    setEditSubtotal(inv.subtotal ?? inv.totalAmount ?? 0);
    setEditDiscount(inv.discount ?? 0);
    setEditFine(inv.fine ?? 0);
    setEditDueDate(inv.dueDate ? new Date(inv.dueDate).toISOString().slice(0, 10) : '');
    setEditStatus(inv.status || 'unpaid');
    setEditAllowPart(Boolean(inv.allowPartPayment));
    setEditReason('');
  };

  if (isLoading) return <LoadingState text="Loading accounts console..." />;

  const col = colRes?.data || {};
  const def = defRes?.data || {};
  const rec = recRes?.data || {};
  const students = studentsRes?.data || [];
  const invoices = invRes?.data || [];
  const payments = payRes?.data || [];
  const categories = catRes?.data || [];

  const filteredStudents = students.filter((s) => {
    if (!studentQuery.trim()) return true;
    const q = studentQuery.toLowerCase();
    return (
      (s.user?.name || '').toLowerCase().includes(q) ||
      (s.rollNo || '').toLowerCase().includes(q) ||
      (s.class?.name || '').toLowerCase().includes(q)
    );
  });

  const visibleInvoices = selectedStudentId
    ? invoices.filter((i) => String(i.student?._id) === String(selectedStudentId))
    : invoices;

  return (
    <div>
      <PageHeader
        title="Accounts & Finance Console"
        subtitle="Manage student fee records, fee structures, offline receipts, refunds, and daily reconciliation."
      />

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      <ErrorAlert error={offlineMut.error || structMut.error || refundMut.error || createInvMut.error || adjustMut.error} />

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
          { id: 'students', label: 'Student Fee Records' },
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
                <tr><th>Invoice</th><th>Student</th><th>Class</th><th>Balance</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {(def.invoices || []).map((i) => (
                  <tr key={i._id}>
                    <td>{i.invoiceNo}</td>
                    <td>{i.student?.user?.name} ({i.student?.rollNo})</td>
                    <td>{i.student?.class?.name}</td>
                    <td className="fw-semibold">INR {i.balance.toLocaleString('en-IN')}</td>
                    <td><span className="badge bg-warning text-dark text-capitalize">{i.status}</span></td>
                    <td>
                      <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => openEditModal(i)}>
                        Edit Fee
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'students' && (
        <div className="row g-4">
          <div className="col-lg-5">
            <div className="hr-card p-3 mb-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="mb-0">Enrolled Students ({students.length})</h6>
                {selectedStudentId && (
                  <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setSelectedStudentId('')}>
                    Show all
                  </button>
                )}
              </div>
              <input
                className="form-control form-control-sm mb-2"
                placeholder="Search student by name, roll no, class..."
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
              />
              <div className="list-group list-group-flush" style={{ maxHeight: 280, overflowY: 'auto' }}>
                {filteredStudents.map((s) => {
                  const sInvs = invoices.filter((i) => String(i.student?._id) === String(s._id));
                  const sBal = sInvs.reduce((sum, i) => sum + (i.balance || 0), 0);
                  const active = String(selectedStudentId) === String(s._id);
                  return (
                    <button
                      key={s._id}
                      type="button"
                      className={`list-group-item list-group-item-action d-flex justify-content-between align-items-center ${active ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedStudentId(s._id);
                        setNewInvStudentId(s._id);
                      }}
                    >
                      <div>
                        <div className="fw-semibold small">{s.user?.name}</div>
                        <small className="opacity-75">{s.rollNo} • {s.class?.name}</small>
                      </div>
                      <span className="badge badge-indigo">Bal: INR {sBal.toLocaleString('en-IN')}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="hr-card p-3">
              <h6>Create Fee Invoice</h6>
              <form onSubmit={(e) => createInvMut.mutate(e)}>
                <select
                  className="form-select form-select-sm mb-2"
                  value={newInvStudentId || selectedStudentId || students[0]?._id || ''}
                  onChange={(e) => setNewInvStudentId(e.target.value)}
                  required
                >
                  {students.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.user?.name} ({s.rollNo})
                    </option>
                  ))}
                </select>
                <select
                  className="form-select form-select-sm mb-2"
                  value={newInvCategoryId || categories[0]?._id || ''}
                  onChange={(e) => setNewInvCategoryId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
                <input
                  className="form-control form-control-sm mb-2"
                  placeholder="Fee Title"
                  value={newInvTitle}
                  onChange={(e) => setNewInvTitle(e.target.value)}
                  required
                />
                <input
                  type="number"
                  className="form-control form-control-sm mb-2"
                  placeholder="Amount (INR)"
                  value={newInvAmount}
                  onChange={(e) => setNewInvAmount(e.target.value)}
                  min={1}
                  required
                />
                <div className="form-check mb-2">
                  <input
                    id="allowPartNewInv"
                    type="checkbox"
                    className="form-check-input"
                    checked={newInvAllowPart}
                    onChange={(e) => setNewInvAllowPart(e.target.checked)}
                  />
                  <label htmlFor="allowPartNewInv" className="form-check-label small">Allow partial payment</label>
                </div>
                <button type="submit" className="btn btn-indigo btn-sm w-100" disabled={!students.length || createInvMut.isPending}>
                  Issue Invoice
                </button>
              </form>
            </div>
          </div>

          <div className="col-lg-7">
            <div className="hr-card p-3">
              <h6>Fee Records ({visibleInvoices.length})</h6>
              <div className="table-responsive">
                <table className="table table-sm align-middle">
                  <thead>
                    <tr><th>Invoice</th><th>Student</th><th>Total</th><th>Discount</th><th>Fine</th><th>Balance</th><th>Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {visibleInvoices.map((inv) => (
                      <tr key={inv._id}>
                        <td className="small fw-semibold">{inv.invoiceNo}</td>
                        <td className="small">{inv.student?.user?.name} ({inv.student?.rollNo})</td>
                        <td className="small">INR {(inv.subtotal ?? inv.totalAmount).toLocaleString('en-IN')}</td>
                        <td className="small">INR {(inv.discount || 0).toLocaleString('en-IN')}</td>
                        <td className="small">INR {(inv.fine || 0).toLocaleString('en-IN')}</td>
                        <td className="small fw-semibold">INR {inv.balance.toLocaleString('en-IN')}</td>
                        <td><span className="badge badge-indigo text-capitalize">{inv.status}</span></td>
                        <td>
                          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => openEditModal(inv)}>
                            Edit Fee
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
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

      <DrawerModal
        open={Boolean(editingInv)}
        title={`Edit Fee Record — ${editingInv?.invoiceNo || ''}`}
        onClose={() => setEditingInv(null)}
      >
        {editingInv && (
          <form onSubmit={(e) => adjustMut.mutate(e)}>
            <p className="small text-muted">
              Student: <strong>{editingInv.student?.user?.name}</strong> ({editingInv.student?.rollNo})
              <br />
              Paid so far: INR {(editingInv.amountPaid || 0).toLocaleString('en-IN')}
            </p>
            <div className="mb-2">
              <label htmlFor="editSubtotal" className="form-label small">Subtotal (INR)</label>
              <input
                id="editSubtotal"
                type="number"
                className="form-control"
                value={editSubtotal}
                onChange={(e) => setEditSubtotal(e.target.value)}
                min={0}
                required
              />
            </div>
            <div className="row g-2 mb-2">
              <div className="col-6">
                <label htmlFor="editDiscount" className="form-label small">Discount / Concession (INR)</label>
                <input
                  id="editDiscount"
                  type="number"
                  className="form-control"
                  value={editDiscount}
                  onChange={(e) => setEditDiscount(e.target.value)}
                  min={0}
                />
              </div>
              <div className="col-6">
                <label htmlFor="editFine" className="form-label small">Late Fine (INR)</label>
                <input
                  id="editFine"
                  type="number"
                  className="form-control"
                  value={editFine}
                  onChange={(e) => setEditFine(e.target.value)}
                  min={0}
                />
              </div>
            </div>
            <div className="row g-2 mb-2">
              <div className="col-6">
                <label htmlFor="editDueDate" className="form-label small">Due Date</label>
                <input
                  id="editDueDate"
                  type="date"
                  className="form-control"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                />
              </div>
              <div className="col-6">
                <label htmlFor="editStatus" className="form-label small">Status</label>
                <select
                  id="editStatus"
                  className="form-select"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="overdue">Overdue</option>
                  <option value="waived">Waived</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
            <div className="form-check mb-2">
              <input
                id="editAllowPart"
                type="checkbox"
                className="form-check-input"
                checked={editAllowPart}
                onChange={(e) => setEditAllowPart(e.target.checked)}
              />
              <label htmlFor="editAllowPart" className="form-check-label small">Allow partial payment</label>
            </div>
            <div className="mb-3">
              <label htmlFor="editReason" className="form-label small">Adjustment Reason (Required for Audit Log)</label>
              <input
                id="editReason"
                className="form-control"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="e.g. Sports scholarship or fee correction"
                required
              />
            </div>
            <button type="submit" className="btn btn-indigo w-100" disabled={adjustMut.isPending}>
              {adjustMut.isPending ? 'Saving...' : 'Save Fee Changes'}
            </button>
          </form>
        )}
      </DrawerModal>
    </div>
  );
}
