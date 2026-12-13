import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { libraryApi } from '../../api/services';
import { downloadWithAuth } from '../../api/client';
import { LoadingState, ErrorAlert, PageHeader } from '../../components/CommonUI';

export default function LibrarianConsole() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('desk');
  const [rollNo, setRollNo] = useState('CS24001');
  const [barcode, setBarcode] = useState('');
  const [returnBarcode, setReturnBarcode] = useState('');
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [category, setCategory] = useState('Computer Science');
  const [isbn13, setIsbn13] = useState('');
  const [csvText, setCsvText] = useState('');
  const [msg, setMsg] = useState('');

  const { data: issuedRes, isLoading } = useQuery({
    queryKey: ['lib-rep-issued'],
    queryFn: () => libraryApi.report('issued'),
  });
  const { data: overdueRes } = useQuery({
    queryKey: ['lib-rep-overdue'],
    queryFn: () => libraryApi.report('overdue'),
  });

  const issueMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return libraryApi.issueLoan({ rollNo, barcode });
    },
    onSuccess: () => {
      setMsg('Book issued successfully!');
      setBarcode('');
      qc.invalidateQueries();
    },
  });

  const returnMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return libraryApi.returnLoan('by-barcode', { barcode: returnBarcode });
    },
    onSuccess: (res) => {
      const fine = res.data?.fineAmount || 0;
      setMsg(`Book returned.${fine > 0 ? ` Overdue fine INR ${fine} invoiced.` : ''}`);
      setReturnBarcode('');
      qc.invalidateQueries();
    },
  });

  const addBookMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return libraryApi.createBook({
        title,
        authors: authors.split(',').map((s) => s.trim()).filter(Boolean),
        category,
        isbn13,
      });
    },
    onSuccess: () => {
      setMsg('Book title added to catalog.');
      setTitle('');
      setAuthors('');
      setIsbn13('');
      qc.invalidateQueries();
    },
  });

  const importMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return libraryApi.importBooks(csvText);
    },
    onSuccess: (res) => {
      setMsg(`Imported ${res.data.importedTitles} titles and ${res.data.importedCopies} copies.`);
      setCsvText('');
      qc.invalidateQueries();
    },
  });

  if (isLoading) return <LoadingState text="Loading librarian desk..." />;

  return (
    <div>
      <PageHeader title="Librarian Desk & Catalog" subtitle="Keyboard-wedge barcode issue/return, bulk CSV import, and circulation reports." />

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      <ErrorAlert error={issueMut.error || returnMut.error || addBookMut.error || importMut.error} />

      <ul className="nav nav-pills mb-3">
        {[
          { id: 'desk', label: 'Issue / Return Desk' },
          { id: 'catalog', label: 'Add & Import Books' },
          { id: 'reports', label: 'Issued & Overdue Reports' },
        ].map((t) => (
          <li key={t.id} className="nav-item">
            <button type="button" className={`nav-link ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      {tab === 'desk' && (
        <div className="row g-4">
          <div className="col-md-6">
            <div className="hr-card p-4 h-100">
              <h5>Issue Book</h5>
              <form onSubmit={(e) => issueMut.mutate(e)} className="mt-3">
                <div className="mb-2">
                  <label className="form-label small">Student Roll No</label>
                  <input className="form-control" value={rollNo} onChange={(e) => setRollNo(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label small">Copy Barcode</label>
                  <input className="form-control" placeholder="e.g. BC-001" value={barcode} onChange={(e) => setBarcode(e.target.value)} required />
                </div>
                <button type="submit" className="btn btn-indigo w-100">Issue Copy</button>
              </form>
            </div>
          </div>

          <div className="col-md-6">
            <div className="hr-card p-4 h-100">
              <h5>Return Book</h5>
              <form onSubmit={(e) => returnMut.mutate(e)} className="mt-3">
                <div className="mb-3">
                  <label className="form-label small">Scan / Enter Copy Barcode</label>
                  <input className="form-control" placeholder="e.g. BC-003" value={returnBarcode} onChange={(e) => setReturnBarcode(e.target.value)} required />
                </div>
                <button type="submit" className="btn btn-coral w-100">Check In Return</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="row g-4">
          <div className="col-md-6">
            <div className="hr-card p-4 h-100">
              <h5>Add Book Title</h5>
              <form onSubmit={(e) => addBookMut.mutate(e)}>
                <input className="form-control mb-2" placeholder="Book Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
                <input className="form-control mb-2" placeholder="Authors (comma-separated)" value={authors} onChange={(e) => setAuthors(e.target.value)} />
                <input className="form-control mb-2" placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} required />
                <input className="form-control mb-3" placeholder="ISBN-13" value={isbn13} onChange={(e) => setIsbn13(e.target.value)} />
                <button type="submit" className="btn btn-indigo">Add Title</button>
              </form>
            </div>
          </div>

          <div className="col-md-6">
            <div className="hr-card p-4 h-100">
              <h5>Bulk CSV Import</h5>
              <p className="small text-muted">Header: <code>title,authors,isbn13,category,department,copies,section,rack,shelf</code></p>
              <form onSubmit={(e) => importMut.mutate(e)}>
                <textarea className="form-control mb-3" rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} required />
                <button type="submit" className="btn btn-outline-primary">Import Catalog</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="hr-card p-3">
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <h5 className="mb-0">Currently Issued ({(issuedRes?.data || []).length}) & Overdue ({(overdueRes?.data || []).length})</h5>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => downloadWithAuth('/library/reports/issued?format=csv', 'library-issued.csv')}
              >
                Issued CSV
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => downloadWithAuth('/library/reports/overdue?format=csv', 'library-overdue.csv')}
              >
                Overdue CSV
              </button>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-sm">
              <thead><tr><th>Roll No</th><th>Student</th><th>Book</th><th>Barcode</th><th>Due Date</th></tr></thead>
              <tbody>
                {(issuedRes?.data || []).map((r, i) => (
                  <tr key={i}>
                    <td>{r.rollNo}</td><td>{r.student}</td><td>{r.book}</td><td><code>{r.barcode}</code></td><td>{r.dueDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
