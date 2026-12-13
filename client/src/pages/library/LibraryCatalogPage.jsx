import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { libraryApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

function AvailabilityBadge({ book }) {
  if (book.availabilityStatus === 'reference_only') {
    return <span className="badge bg-secondary">Reference only</span>;
  }
  if (book.availabilityStatus === 'available') {
    return (
      <span className="badge bg-success">
        Available: {book.availableCopies} of {book.totalCopies} copies
      </span>
    );
  }
  if (book.availabilityStatus === 'all_issued') {
    return (
      <span className="badge bg-warning text-dark">
        All copies issued{book.expectedReturnDate ? ` • Back by ${new Date(book.expectedReturnDate).toLocaleDateString()}` : ''}
      </span>
    );
  }
  return <span className="badge bg-danger">Unavailable</span>;
}

export default function LibraryCatalogPage() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState('relevance');

  const { data: catRes } = useQuery({ queryKey: ['lib-categories'], queryFn: libraryApi.categories });
  const { data, isLoading, error } = useQuery({
    queryKey: ['lib-books', q, category, availableOnly, sort],
    queryFn: () =>
      libraryApi.books({
        q: q || undefined,
        category: category || undefined,
        available: availableOnly ? 'true' : undefined,
        sort,
      }),
  });

  const categories = catRes?.data?.categories || [];
  const books = data?.data || [];

  return (
    <div>
      <PageHeader
        title="Library Catalog"
        subtitle="Check live shelf availability, rack locations, and expected return dates."
      />

      <div className="hr-card p-3 mb-4">
        <div className="row g-2 align-items-center">
          <div className="col-md-5">
            <input
              className="form-control"
              placeholder="Search by title, author, ISBN, or topic..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="col-md-3">
            <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <select className="form-select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="relevance">Relevance</option>
              <option value="title">Title A-Z</option>
              <option value="popular">Most Borrowed</option>
              <option value="newest">Newest</option>
            </select>
          </div>
          <div className="col-md-2">
            <div className="form-check">
              <input
                id="availFilter"
                type="checkbox"
                className="form-check-input"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              <label htmlFor="availFilter" className="form-check-label small">Available only</label>
            </div>
          </div>
        </div>
      </div>

      <ErrorAlert error={error} />
      {isLoading ? (
        <LoadingState text="Searching catalog..." />
      ) : books.length === 0 ? (
        <EmptyState icon="bi-book" title="No matching books found" subtitle="Try broadening your search terms." />
      ) : (
        <div className="row g-3">
          {books.map((b) => (
            <div key={b._id} className="col-md-6 col-xl-4">
              <div className="hr-card p-3 h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <span className="badge badge-indigo">{b.category}</span>
                    <AvailabilityBadge book={b} />
                  </div>
                  <h6 className="mb-1">{b.title}</h6>
                  <div className="small text-muted mb-2">{(b.authors || []).join(', ')}</div>
                  {(b.recommendedFor || []).length > 0 && (
                    <div className="small text-primary mb-2">
                      <i className="bi bi-star-fill me-1" />Recommended by faculty
                    </div>
                  )}
                </div>
                <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                  <small className="text-muted">ISBN {b.isbn13 || '-'}</small>
                  <Link to={`/library/books/${b._id}`} className="btn btn-outline-primary btn-sm">
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
