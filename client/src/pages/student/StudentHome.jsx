import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorAlert, AttendanceRing, PageHeader, EmptyState } from '../../components/CommonUI';

export default function StudentHome() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['student-dashboard'],
    queryFn: dashboardApi.student,
  });

  if (isLoading) return <LoadingState text="Loading student dashboard..." />;
  if (error) return <ErrorAlert error={error} />;

  const d = data?.data || {};
  const att = d.attendance || { overallPercent: 100, threshold: 75, belowThreshold: false };
  const lessons = d.lessonsToday || [];
  const dueWork = d.dueWork || [];
  const announcements = d.announcements || [];
  const report = d.reportCard || {};

  return (
    <div>
      <PageHeader
        title={`Hi, ${user?.name}`}
        subtitle={`${d.student?.class?.name || ''} • Roll ${d.student?.rollNo || ''}`}
      />

      {att.belowThreshold && (
        <div className="alert alert-warning d-flex align-items-center gap-2">
          <i className="bi bi-exclamation-circle-fill" />
          <span>
            Your attendance ({att.overallPercent}%) is below the {att.threshold}% college requirement.
          </span>
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="hr-card p-3 d-flex align-items-center gap-3 h-100">
            <AttendanceRing percent={att.overallPercent} threshold={att.threshold} size={78} />
            <div>
              <div className="text-muted small">Attendance</div>
              <Link to="/student/attendance" className="small text-decoration-none">Details</Link>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="hr-card p-3 h-100">
            <div className="text-muted small">Overall Grade</div>
            <div className="fs-3 fw-bold">{report.overallGrade || 'N/A'}</div>
            <div className="small text-muted">Avg {report.overallAverage || 0}%</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="hr-card p-3 h-100">
            <div className="text-muted small">Fees Due</div>
            <div className="fs-3 fw-bold">INR {(d.totalDueFees || 0).toLocaleString('en-IN')}</div>
            <Link to="/fees" className="small text-decoration-none">View & pay</Link>
          </div>
        </div>
        <div className="col-md-3">
          <div className="hr-card p-3 h-100">
            <div className="text-muted small">Library Books</div>
            <div className="fs-3 fw-bold">{d.activeLoansCount || 0}</div>
            <Link to="/library/me" className="small text-decoration-none">My Library</Link>
          </div>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="hr-card p-3 h-100">
            <h5 className="mb-3">Today&apos;s Classes</h5>
            {lessons.length === 0 ? (
              <EmptyState icon="bi-calendar2" title="No lessons today" />
            ) : (
              lessons.map((l) => (
                <div key={l._id} className="border-bottom pb-2 mb-2 d-flex justify-content-between">
                  <div>
                    <div className="fw-semibold small">{l.subject?.name}</div>
                    <small className="text-muted">{l.room || 'TBA'}</small>
                  </div>
                  <span className="badge badge-indigo align-self-center">{l.startTime}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="hr-card p-3 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">Work Due</h5>
              <Link to="/student/assignments" className="small text-decoration-none">All</Link>
            </div>
            {dueWork.length === 0 ? (
              <EmptyState icon="bi-check2-all" title="All caught up!" />
            ) : (
              dueWork.map((a) => (
                <div key={a._id} className="border-bottom pb-2 mb-2">
                  <div className="fw-semibold small">{a.title}</div>
                  <small className="text-muted">
                    {a.subject?.code} • Due {new Date(a.dueDate).toLocaleDateString()}
                  </small>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="hr-card p-3 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">Latest Announcements</h5>
              <Link to="/student/announcements" className="small text-decoration-none">All</Link>
            </div>
            {announcements.length === 0 ? (
              <EmptyState icon="bi-megaphone" title="No announcements" />
            ) : (
              announcements.map((a) => (
                <div key={a._id} className="border-bottom pb-2 mb-2">
                  <div className="fw-semibold small">{a.title}</div>
                  <small className="text-muted d-block text-truncate">{a.body}</small>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
