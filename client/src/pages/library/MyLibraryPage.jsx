import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { libraryApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

export default function MyLibraryPage() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['my-library'], queryFn: libraryApi.myLibrary });

  const renewMut = useMutation({
    mutationFn: libraryApi.renewLoan,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-library'] }),
  });

  const cancelResMut = useMutation({
    mutationFn: libraryApi.cancelReservation,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-library'] }),
  });

  if (isLoading) return <LoadingState text="Loading your library account..." />;
  if (error) return <ErrorAlert error={error} />;

  const d = data?.data || { loans: [], history: [], reservations: [], fines: [], wishlist: [] };

  return (
    <div>
      <PageHeader title="My Library" subtitle="Borrowed books, active reservations, fines, and saved wishlist." />
      <ErrorAlert error={renewMut.error || cancelResMut.error} />

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="hr-card p-3 h-100">
            <h5 className="mb-3">Currently Borrowed ({d.loans.length})</h5>
            {d.loans.length === 0 ? (
              <EmptyState title="No active loans" />
            ) : (
              d.loans.map((l) => (
                <div key={l._id} className="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
                  <div>
                    <div className="fw-semibold small">{l.book?.title}</div>
                    <small className={l.status === 'overdue' ? 'text-danger fw-semibold' : 'text-muted'}>
                      Barcode {l.copy?.barcode} • Due {new Date(l.dueDate).toLocaleDateString()}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    disabled={renewMut.isPending}
                    onClick={() => renewMut.mutate(l._id)}
                  >
                    Renew
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="hr-card p-3 h-100">
            <h5 className="mb-3">Reservations ({d.reservations.length})</h5>
            {d.reservations.length === 0 ? (
              <EmptyState title="No active reservations" />
            ) : (
              d.reservations.map((r) => (
                <div key={r._id} className="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
                  <div>
                    <div className="fw-semibold small">{r.book?.title}</div>
                    <small className="text-capitalize text-muted">Status: {r.status}</small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => cancelResMut.mutate(r._id)}
                  >
                    Cancel
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="hr-card p-3 h-100">
            <h5 className="mb-3">Library Fines</h5>
            {d.fines.length === 0 ? (
              <EmptyState title="No library fines" />
            ) : (
              d.fines.map((f) => (
                <div key={f._id} className="border-bottom py-2 d-flex justify-content-between align-items-center">
                  <div>
                    <div className="small fw-semibold">{f.invoiceNo}</div>
                    <small className="text-muted">Balance: INR {f.balance}</small>
                  </div>
                  {f.balance > 0 && (
                    <Link to="/fees" className="btn btn-indigo btn-sm">Pay Fine</Link>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="hr-card p-3 h-100">
            <h5 className="mb-3">Wishlist ({d.wishlist.length})</h5>
            {d.wishlist.length === 0 ? (
              <EmptyState title="Wishlist is empty" />
            ) : (
              d.wishlist.map((b) => (
                <div key={b._id} className="border-bottom py-2 d-flex justify-content-between align-items-center">
                  <Link to={`/library/books/${b._id}`} className="small fw-semibold text-decoration-none">
                    {b.title}
                  </Link>
                  <span className="badge badge-indigo">{b.availableCopies}/{b.totalCopies}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
