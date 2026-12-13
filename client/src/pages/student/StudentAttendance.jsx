import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { attendanceApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorAlert, AttendanceRing, PageHeader, EmptyState } from '../../components/CommonUI';

export default function StudentAttendance() {
  const { profile } = useAuth();
  const studentId = profile?._id;

  const { data, isLoading, error } = useQuery({
    queryKey: ['student-attendance', studentId],
    queryFn: () => attendanceApi.studentSummary(studentId),
    enabled: Boolean(studentId),
  });

  if (isLoading) return <LoadingState text="Loading attendance..." />;
  if (error) return <ErrorAlert error={error} />;

  const summary = data?.data || { overallPercent: 100, threshold: 75, bySubject: [], history: [] };

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Subject-wise breakdown and daily attendance log." />

      {summary.belowThreshold && (
        <div className="alert alert-danger">
          Warning: Your overall attendance ({summary.overallPercent}%) is below the {summary.threshold}% threshold.
        </div>
      )}

      <div className="row g-4 mb-4">
        <div className="col-md-4">
          <div className="hr-card p-4 text-center h-100">
            <AttendanceRing percent={summary.overallPercent} threshold={summary.threshold} size={120} />
            <div className="mt-2 fw-semibold">Overall Attendance</div>
            <small className="text-muted">
              {summary.presentCount} / {summary.totalSessions} classes attended
            </small>
          </div>
        </div>
        <div className="col-md-8">
          <div className="hr-card p-3 h-100">
            <h5 className="mb-3">By Subject</h5>
            {summary.bySubject.length === 0 ? (
              <EmptyState title="No sessions recorded yet" />
            ) : (
              summary.bySubject.map((item) => (
                <div key={item.subject?._id} className="mb-3">
                  <div className="d-flex justify-content-between small mb-1">
                    <span className="fw-semibold">{item.subject?.name} ({item.subject?.code})</span>
                    <span>{item.percent}% ({item.present}/{item.total})</span>
                  </div>
                  <div className="progress" style={{ height: 8 }}>
                    <div
                      className={`progress-bar ${item.percent < summary.threshold ? 'bg-danger' : 'bg-primary'}`}
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="hr-card p-3">
        <h5 className="mb-3">Daily History</h5>
        {summary.history.length === 0 ? (
          <EmptyState title="No history yet" />
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Period</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Remark</th>
                </tr>
              </thead>
              <tbody>
                {summary.history.map((h) => (
                  <tr key={h.sessionId}>
                    <td>{new Date(h.date).toLocaleDateString()}</td>
                    <td>P{h.period}</td>
                    <td>{h.subject?.name}</td>
                    <td>
                      <span
                        className={`badge text-capitalize ${
                          h.status === 'present' ? 'bg-success' : h.status === 'absent' ? 'bg-danger' : 'bg-warning text-dark'
                        }`}
                      >
                        {h.status}
                      </span>
                    </td>
                    <td className="text-muted small">{h.remark || '-'}</td>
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
