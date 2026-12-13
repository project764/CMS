import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorAlert, AttendanceRing, PageHeader, EmptyState } from '../../components/CommonUI';

export default function ParentHome() {
  const { user } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['parent-dashboard', selectedChildId],
    queryFn: () => dashboardApi.parent(selectedChildId || undefined),
  });

  if (isLoading) return <LoadingState text="Loading parent portal..." />;
  if (error) return <ErrorAlert error={error} />;

  const d = data?.data || {};
  const children = d.children || [];
  const summary = d.selectedSummary;
  const activeId = selectedChildId || summary?.child?._id || children[0]?._id || '';

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.name}`}
        subtitle="Real-time academic, attendance, fee, and library visibility."
        actions={
          children.length > 0 && (
            <div className="d-flex align-items-center gap-2">
              <label htmlFor="childSwitcher" className="small fw-semibold mb-0">Select Child:</label>
              <select
                id="childSwitcher"
                className="form-select form-select-sm"
                style={{ width: 'auto' }}
                value={activeId}
                onChange={(e) => setSelectedChildId(e.target.value)}
              >
                {children.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.user?.name} ({c.class?.name})
                  </option>
                ))}
              </select>
            </div>
          )
        }
      />

      {!summary ? (
        <EmptyState title="No linked students found" subtitle="Ask college Admin to link your child account." />
      ) : (
        <>
          {summary.attendance?.belowThreshold && (
            <div className="alert alert-warning">
              Alert: {summary.child?.user?.name}&apos;s attendance ({summary.attendance.overallPercent}%) is below{' '}
              {summary.attendance.threshold}%.
            </div>
          )}

          <div className="row g-3 mb-4">
            <div className="col-md-3">
              <div className="hr-card p-3 d-flex align-items-center gap-3 h-100">
                <AttendanceRing
                  percent={summary.attendance?.overallPercent || 0}
                  threshold={summary.attendance?.threshold || 75}
                  size={74}
                />
                <div>
                  <div className="text-muted small">Attendance</div>
                  <Link to="/parent/academics" className="small text-decoration-none">History</Link>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="hr-card p-3 h-100">
                <div className="text-muted small">Overall Grade</div>
                <div className="fs-3 fw-bold">{summary.reportCard?.overallGrade || 'N/A'}</div>
                <small className="text-muted">Avg {summary.reportCard?.overallAverage || 0}%</small>
              </div>
            </div>
            <div className="col-md-3">
              <div className="hr-card p-3 h-100">
                <div className="text-muted small">Pending Fees</div>
                <div className="fs-3 fw-bold">INR {(summary.totalDueFees || 0).toLocaleString('en-IN')}</div>
                <Link to="/fees" className="small text-decoration-none">Pay online</Link>
              </div>
            </div>
            <div className="col-md-3">
              <div className="hr-card p-3 h-100">
                <div className="text-muted small">Library Loans</div>
                <div className="fs-3 fw-bold">{summary.activeLoansCount || 0}</div>
                <Link to="/parent/academics" className="small text-decoration-none">View details</Link>
              </div>
            </div>
          </div>

          <div className="hr-card p-3">
            <h5 className="mb-3">Recent College Announcements</h5>
            {(d.announcements || []).length === 0 ? (
              <EmptyState title="No announcements" />
            ) : (
              d.announcements.map((a) => (
                <div key={a._id} className="border-bottom pb-2 mb-2">
                  <div className="fw-semibold small">{a.title}</div>
                  <p className="text-muted small mb-0">{a.body}</p>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
