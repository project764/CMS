import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

export default function TeacherHome() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['teacher-dashboard'],
    queryFn: dashboardApi.teacher,
  });

  if (isLoading) return <LoadingState text="Loading teacher dashboard..." />;
  if (error) return <ErrorAlert error={error} />;

  const d = data?.data || {};
  const lessons = d.lessonsToday || [];
  const pending = d.pendingAttendance || [];
  const announcements = d.announcements || [];

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.name}`}
        subtitle="Here is your teaching snapshot for today."
        actions={
          <Link to="/teacher/attendance" className="btn btn-indigo btn-sm">
            <i className="bi bi-check2-square me-1" /> Mark Attendance
          </Link>
        }
      />

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="hr-card p-3 h-100">
            <div className="text-muted small">Today&apos;s Lessons</div>
            <div className="fs-3 fw-bold">{lessons.length}</div>
            <Link to="/timetable" className="small text-decoration-none">View weekly timetable</Link>
          </div>
        </div>
        <div className="col-md-4">
          <div className="hr-card p-3 h-100">
            <div className="text-muted small">Pending Attendance</div>
            <div className={`fs-3 fw-bold ${pending.length > 0 ? 'text-danger' : 'text-success'}`}>
              {pending.length}
            </div>
            <Link to="/teacher/attendance" className="small text-decoration-none">Complete sessions</Link>
          </div>
        </div>
        <div className="col-md-4">
          <div className="hr-card p-3 h-100">
            <div className="text-muted small">Ungraded Submissions</div>
            <div className="fs-3 fw-bold">{d.ungradedCount || 0}</div>
            <Link to="/teacher/assignments" className="small text-decoration-none">Review submissions</Link>
          </div>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="hr-card p-3 h-100">
            <h5 className="mb-3">Today&apos;s Timeline</h5>
            {lessons.length === 0 ? (
              <EmptyState icon="bi-calendar2-check" title="No classes scheduled today" />
            ) : (
              <div className="d-flex flex-column gap-2">
                {lessons.map((l) => (
                  <div key={l._id} className="p-2 rounded border d-flex justify-content-between align-items-center">
                    <div>
                      <div className="fw-semibold">{l.subject?.name} ({l.subject?.code})</div>
                      <small className="text-muted">{l.class?.name} • Room {l.room || 'TBA'}</small>
                    </div>
                    <span className="badge badge-indigo">{l.startTime} - {l.endTime}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="hr-card p-3 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">Recent Announcements</h5>
              <Link to="/teacher/announcements" className="btn btn-outline-primary btn-sm">Post New</Link>
            </div>
            {announcements.length === 0 ? (
              <EmptyState icon="bi-megaphone" title="No announcements" />
            ) : (
              announcements.map((a) => (
                <div key={a._id} className="border-bottom pb-2 mb-2">
                  <div className="d-flex justify-content-between">
                    <strong className="small">{a.title}</strong>
                    <span className="badge bg-secondary-subtle text-secondary text-capitalize">{a.priority}</span>
                  </div>
                  <p className="text-muted small mb-0">{a.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
