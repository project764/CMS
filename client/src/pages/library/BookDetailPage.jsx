import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { libraryApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorAlert, PageHeader } from '../../components/CommonUI';

export default function BookDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [msg, setMsg] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['book-detail', id],
    queryFn: () => libraryApi.bookDetail(id),
  });

  const reserveMut = useMutation({
    mutationFn: () => libraryApi.reserve(id),
    onSuccess: () => {
      setMsg('Reservation placed! You will be notified when a copy is returned.');
      qc.invalidateQueries({ queryKey: ['book-detail', id] });
    },
  });

  const wishlistMut = useMutation({
    mutationFn: () => libraryApi.addWishlist(id),
    onSuccess: () => setMsg('Saved to your library wishlist.'),
  });

  if (isLoading) return <LoadingState text="Loading book details..." />;
  if (error) return <ErrorAlert error={error} />;

  const book = data?.data;
  if (!book) return null;

  return (
    <div>
      <PageHeader
        title={book.title}
        subtitle={`By ${(book.authors || []).join(', ')} • ${book.publisher || ''} (${book.year || ''})`}
        actions={
          <Link to="/library" className="btn btn-outline-secondary btn-sm">
            Back to Catalog
          </Link>
        }
      />

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      <ErrorAlert error={reserveMut.error || wishlistMut.error} />

      <div className="row g-4 mb-4">
        <div className="col-lg-8">
          <div className="hr-card p-4 h-100">
            <div className="d-flex flex-wrap gap-2 mb-3">
              <span className="badge badge-indigo">{book.category}</span>
              <span className="badge bg-secondary-subtle text-secondary">Edition: {book.edition || 'Standard'}</span>
              <span className="badge bg-secondary-subtle text-secondary">ISBN: {book.isbn13 || book.isbn10 || 'N/A'}</span>
            </div>
            <p>{book.description}</p>

            <h6 className="mt-4">Physical Copies & Shelf Locations</h6>
            <div className="table-responsive">
              <table className="table table-sm align-middle">
                <thead>
                  <tr><th>Barcode</th><th>Status</th><th>Location</th></tr>
                </thead>
                <tbody>
                  {(book.copies || []).map((c) => (
                    <tr key={c._id}>
                      <td><code>{c.barcode}</code></td>
                      <td className="text-capitalize">{c.status}</td>
                      <td className="small">
                        Section {c.location?.section}, Rack {c.location?.rack}, Shelf {c.location?.shelf}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="hr-card p-4">
            <h5>Availability</h5>
            <div className="fs-4 fw-bold my-2">
              {book.availableCopies} of {book.totalCopies} Available
            </div>
            {book.expectedReturnDate && (
              <p className="small text-muted">
                Earliest expected return: {new Date(book.expectedReturnDate).toLocaleDateString()}
              </p>
            )}
            {user?.role === 'student' && (
              <div className="d-grid gap-2 mt-3">
                {book.availableCopies === 0 && !book.isReferenceOnly && (
                  <button
                    type="button"
                    className="btn btn-indigo"
                    disabled={reserveMut.isPending}
                    onClick={() => reserveMut.mutate()}
                  >
                    Reserve Title
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={wishlistMut.isPending}
                  onClick={() => wishlistMut.mutate()}
                >
                  <i className="bi bi-bookmark-heart me-1" /> Save to Wishlist
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {(book.similarBooks || []).length > 0 && (
        <div className="hr-card p-3">
          <h6 className="mb-3">Similar Books</h6>
          <div className="row g-2">
            {book.similarBooks.map((sb) => (
              <div key={sb._id} className="col-md-3">
                <Link to={`/library/books/${sb._id}`} className="text-decoration-none">
                  <div className="border rounded p-2 h-100">
                    <div className="fw-semibold small text-body">{sb.title}</div>
                    <small className="text-muted">{sb.availableCopies}/{sb.totalCopies} available</small>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
