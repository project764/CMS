import React, { useState } from 'react';
import { feeApi } from '../api/services';
import { ErrorAlert } from './CommonUI';

export default function CheckoutModal({ orderData, onClose, onCompleted }) {
  const [method, setMethod] = useState('upi');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (!orderData) return null;
  const { order } = orderData;

  const triggerOutcome = async (outcome) => {
    setBusy(true);
    setError(null);
    try {
      const res = await feeApi.simulateCheckout({ orderId: order.id, outcome, method });
      onCompleted(outcome, res.data);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 18, 36, 0.5)' }} role="dialog" aria-modal="true">
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">CampusOne Gateway Checkout</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
          </div>
          <div className="modal-body">
            <ErrorAlert error={error} />
            <div className="p-3 rounded bg-body-tertiary mb-3 d-flex justify-content-between align-items-center">
              <div>
                <div className="small text-muted">Order ID: {order.id}</div>
                <div className="fw-bold fs-4">INR {Number(order.amountInr).toLocaleString('en-IN')}</div>
              </div>
              <span className="badge badge-indigo text-uppercase">{order.gatewayName}</span>
            </div>

            <label className="form-label small fw-semibold">Payment Method</label>
            <div className="btn-group w-100 mb-3" role="group">
              {['upi', 'card', 'netbanking', 'wallet'].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`btn btn-sm text-uppercase ${method === m ? 'btn-indigo' : 'btn-outline-secondary'}`}
                  onClick={() => setMethod(m)}
                >
                  {m}
                </button>
              ))}
            </div>

            <p className="small text-muted mb-3">
              Hosted sandbox checkout simulator: no card/bank credentials touch CMS servers. Choose an outcome to test signed webhook settlement:
            </p>

            <div className="d-grid gap-2">
              <button type="button" className="btn btn-success" disabled={busy} onClick={() => triggerOutcome('success')}>
                {busy ? 'Processing...' : 'Complete Payment (Simulate Success)'}
              </button>
              <button type="button" className="btn btn-outline-warning" disabled={busy} onClick={() => triggerOutcome('pending')}>
                Simulate Pending (Auto-Reconcile)
              </button>
              <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => triggerOutcome('failed')}>
                Simulate Failure
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
