import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { parentApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';
import { GradeTrendChart } from '../student/StudentGrades';

export default function ParentAcademics() {
  const [childId, setChildId] = useState('');

  const { data: childrenRes, isLoading: loadingKids } = useQuery({
    queryKey: ['parent-children'],
    queryFn: parentApi.children,
  });

  const children = childrenRes?.data || [];
  const activeId = childId || children[0]?._id || '';

  const { data: sumRes, isLoading, error } = useQuery({
    queryKey: ['parent-child-summary', activeId],
    queryFn: () => parentApi.childSummary(activeId),
    enabled: Boolean(activeId),
  });

  if (loadingKids || isLoading) return <LoadingState text="Loading child records..." />;
  if (error) return <ErrorAlert error={error} />;

  const s = sumRes?.data;
  if (!s) return <EmptyState title="No child data available" />;

  return (
    <div>
      <PageHeader
        title="Grades, Attendance & Assignments"
        subtitle="Read-only academic progress for your linked student."
        actions={
          <select className="form-select form-select-sm" value={activeId} onChange={(e) => setChildId(e.target.value)}>
            {children.map((c) => (
              <option key={c._id} value={c._id}>{c.user?.name} ({c.rollNo})</option>
            ))}
          </select>
        }
      />

      <div className="row g-4 mb-4">
        <div className="col-lg-6">
          <div className="hr-card p-3 h-100">
            <h5>Report Card ({s.reportCard?.term})</h5>
            <GradeTrendChart trend={s.reportCard?.trend || []} />
            <table className="table table-sm mt-2">
              <thead>
                <tr><th>Subject</th><th>Score</th><th>Grade</th></tr>
              </thead>
              <tbody>
                {(s.reportCard?.subjectResults || []).map((r) => (
                  <tr key={r.subject?._id}>
                    <td>{r.subject?.name}</td>
                    <td>{r.total}%</td>
                    <td><span className="badge badge-indigo">{r.grade}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="hr-card p-3 h-100">
            <h5>Attendance & Library</h5>
            <p className="small mb-2">
              Overall: <strong>{s.attendance?.overallPercent}%</strong> ({s.attendance?.presentCount}/{s.attendance?.totalSessions})
            </p>
            {(s.attendance?.bySubject || []).map((b) => (
              <div key={b.subject?._id} className="d-flex justify-content-between small border-bottom py-1">
                <span>{b.subject?.name}</span>
                <strong>{b.percent}%</strong>
              </div>
            ))}
            <h6 className="mt-3">Borrowed Library Books</h6>
            {(s.library?.activeLoans || []).length === 0 ? (
              <p className="text-muted small mb-0">No active loans.</p>
            ) : (
              s.library.activeLoans.map((l) => (
                <div key={l._id} className="small border-bottom py-1 d-flex justify-content-between">
                  <span>{l.book?.title}</span>
                  <span className={l.status === 'overdue' ? 'text-danger fw-semibold' : 'text-muted'}>
                    Due {new Date(l.dueDate).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="hr-card p-3">
        <h5>Assignments Status (Read-Only)</h5>
        {(s.assignments || []).length === 0 ? (
          <EmptyState title="No assignments" />
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead><tr><th>Title</th><th>Subject</th><th>Due</th><th>Status</th></tr></thead>
              <tbody>
                {s.assignments.map((a) => (
                  <tr key={a._id}>
                    <td>{a.title}</td>
                    <td>{a.subject?.code}</td>
                    <td>{new Date(a.dueDate).toLocaleDateString()}</td>
                    <td>
                      <span className="badge badge-indigo text-capitalize">
                        {a.submission?.status || 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
