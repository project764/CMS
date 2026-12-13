import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { assignmentApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState, DrawerModal } from '../../components/CommonUI';

export default function StudentAssignments() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('todo');
  const [selected, setSelected] = useState(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['student-assignments'],
    queryFn: () => assignmentApi.list(),
  });

  const submitMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      const fd = new FormData();
      fd.append('text', text);
      if (file) fd.append('files', file);
      return assignmentApi.submit(selected._id, fd);
    },
    onSuccess: () => {
      setSelected(null);
      setText('');
      setFile(null);
      qc.invalidateQueries({ queryKey: ['student-assignments'] });
    },
  });

  if (isLoading) return <LoadingState text="Loading assignments..." />;
  if (error) return <ErrorAlert error={error} />;

  const items = data?.data || [];
  const filtered = items.filter((a) => {
    const status = a.mySubmission?.status;
    if (tab === 'todo') return !status;
    if (tab === 'submitted') return status === 'submitted';
    return status === 'graded';
  });

  return (
    <div>
      <PageHeader title="Assignments" subtitle="View briefs, rubrics, submit work, and read teacher feedback." />

      <ul className="nav nav-pills mb-3">
        {[
          { id: 'todo', label: 'To Do' },
          { id: 'submitted', label: 'Submitted' },
          { id: 'graded', label: 'Graded' },
        ].map((t) => (
          <li key={t.id} className="nav-item">
            <button
              type="button"
              className={`nav-link ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      {filtered.length === 0 ? (
        <EmptyState icon="bi-journal-check" title={`No ${tab} assignments`} />
      ) : (
        <div className="row g-3">
          {filtered.map((a) => (
            <div key={a._id} className="col-md-6">
              <div className="hr-card p-3 h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-start">
                    <span className="badge badge-indigo">{a.subject?.code}</span>
                    <small className="text-muted">Due {new Date(a.dueDate).toLocaleDateString()}</small>
                  </div>
                  <h6 className="mt-2">{a.title}</h6>
                  <p className="text-muted small mb-2">{a.description}</p>
                </div>
                <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                  <small className="fw-semibold">
                    {a.mySubmission?.status === 'graded'
                      ? `Score: ${a.mySubmission.marks}/${a.maxMarks}`
                      : `Max ${a.maxMarks} marks`}
                  </small>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => {
                      setSelected(a);
                      setText(a.mySubmission?.text || '');
                    }}
                  >
                    Open Drawer
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <DrawerModal open={Boolean(selected)} title={selected?.title || ''} onClose={() => setSelected(null)}>
        {selected && (
          <>
            <p className="small text-muted">
              {selected.subject?.name} • Due {new Date(selected.dueDate).toLocaleString()} • Max {selected.maxMarks} marks
            </p>
            <p>{selected.description}</p>

            {(selected.rubric || []).length > 0 && (
              <div className="mb-3">
                <h6>Rubric</h6>
                <ul className="list-group list-group-flush small">
                  {selected.rubric.map((r, i) => (
                    <li key={i} className="list-group-item d-flex justify-content-between px-0">
                      <span>{r.criterion}</span>
                      <strong>{r.points} pts</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {selected.mySubmission?.status === 'graded' ? (
              <div className="alert alert-success">
                <div className="fw-bold">Marks: {selected.mySubmission.marks} / {selected.maxMarks}</div>
                <div>Feedback: {selected.mySubmission.feedback || 'Great job'}</div>
              </div>
            ) : (
              <form onSubmit={(e) => submitMut.mutate(e)}>
                <ErrorAlert error={submitMut.error} />
                <div className="mb-2">
                  <label className="form-label small">Submission Notes / Answer</label>
                  <textarea className="form-control" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
                </div>
                <div className="mb-3">
                  <label className="form-label small">Attach File (PDF/DOCX/ZIP/Image, max 10 MB)</label>
                  <input type="file" className="form-control" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                </div>
                <button type="submit" className="btn btn-indigo w-100" disabled={submitMut.isPending}>
                  {selected.mySubmission ? 'Resubmit Work' : 'Submit Assignment'}
                </button>
              </form>
            )}
          </>
        )}
      </DrawerModal>
    </div>
  );
}
