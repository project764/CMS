import React, { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { attendanceApi } from '../../api/services';
import { downloadWithAuth } from '../../api/client';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

const STATUSES = ['present', 'absent', 'late', 'excused'];

export default function TeacherAttendance() {
  const [selectedCourse, setSelectedCourse] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [period, setPeriod] = useState(1);
  const [marks, setMarks] = useState({});
  const [remarks, setRemarks] = useState({});
  const [msg, setMsg] = useState('');

  const { data: coursesRes, isLoading: loadingCourses, error: courseErr } = useQuery({
    queryKey: ['teacher-courses'],
    queryFn: attendanceApi.teacherCourses,
  });

  const courses = coursesRes?.data || [];

  useEffect(() => {
    if (!selectedCourse && courses.length > 0) {
      setSelectedCourse(`${courses[0].class._id}|${courses[0].subject._id}`);
    }
  }, [courses, selectedCourse]);

  const [classId, subjectId] = selectedCourse ? selectedCourse.split('|') : ['', ''];

  const { data: rosterRes, isLoading: loadingRoster, error: rosterErr, refetch } = useQuery({
    queryKey: ['attendance-roster', classId, subjectId, date, period],
    queryFn: () => attendanceApi.newRoster({ class: classId, subject: subjectId, date, period }),
    enabled: Boolean(classId && subjectId),
  });

  const students = rosterRes?.data?.students || [];
  const existingSession = rosterRes?.data?.existingSession;

  useEffect(() => {
    if (!students.length) return;
    const initMarks = {};
    const initRemarks = {};
    for (const s of students) {
      const existingRec = existingSession?.records?.find((r) => String(r.student) === String(s._id));
      initMarks[s._id] = existingRec?.status || 'present';
      initRemarks[s._id] = existingRec?.remark || '';
    }
    setMarks(initMarks);
    setRemarks(initRemarks);
  }, [students, existingSession]);

  const submitMut = useMutation({
    mutationFn: () => {
      const records = students.map((s) => ({
        student: s._id,
        status: marks[s._id] || 'present',
        remark: remarks[s._id] || '',
      }));
      if (existingSession) {
        return attendanceApi.updateSession(existingSession._id, { records });
      }
      return attendanceApi.submitSession({ classId, subjectId, date, period: Number(period), records });
    },
    onSuccess: () => {
      setMsg('Attendance saved successfully!');
      refetch();
    },
  });

  const markAllPresent = () => {
    const next = {};
    students.forEach((s) => {
      next[s._id] = 'present';
    });
    setMarks(next);
  };

  if (loadingCourses) return <LoadingState text="Loading assigned classes..." />;
  if (courseErr) return <ErrorAlert error={courseErr} />;

  return (
    <div>
      <PageHeader
        title="Take Attendance"
        subtitle="Default all present — tap only exceptions for fast class marking."
        actions={
          classId && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => downloadWithAuth(`/attendance/class/${classId}?format=csv`, 'attendance.csv')}
            >
              <i className="bi bi-download me-1" /> Export CSV
            </button>
          )
        }
      />

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      <ErrorAlert error={rosterErr || submitMut.error} />

      <div className="hr-card p-3 mb-4">
        <div className="row g-3 align-items-end">
          <div className="col-md-5">
            <label htmlFor="courseSelect" className="form-label small fw-semibold">Class & Subject</label>
            <select
              id="courseSelect"
              className="form-select"
              value={selectedCourse}
              onChange={(e) => {
                setSelectedCourse(e.target.value);
                setMsg('');
              }}
            >
              {courses.map((c) => (
                <option key={c._id} value={`${c.class._id}|${c.subject._id}`}>
                  {c.class.name} — {c.subject.code} {c.subject.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-3">
            <label htmlFor="attDate" className="form-label small fw-semibold">Date</label>
            <input
              id="attDate"
              type="date"
              className="form-control"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="col-md-2">
            <label htmlFor="attPeriod" className="form-label small fw-semibold">Period</label>
            <input
              id="attPeriod"
              type="number"
              min={1}
              max={8}
              className="form-control"
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value))}
            />
          </div>
          <div className="col-md-2">
            <button type="button" className="btn btn-outline-primary w-100" onClick={markAllPresent}>
              Mark All Present
            </button>
          </div>
        </div>
      </div>

      {loadingRoster ? (
        <LoadingState text="Loading class roster..." />
      ) : students.length === 0 ? (
        <EmptyState title="No students enrolled in this class" />
      ) : (
        <div className="hr-card p-3">
          {existingSession && (
            <div className="alert alert-info py-2 small">
              Editing existing attendance session (24-hour teacher edit window applies).
            </div>
          )}
          <div className="table-responsive">
            <table className="table align-middle mb-3">
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Student</th>
                  <th>Status</th>
                  <th>Remark</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s._id}>
                    <td className="fw-semibold">{s.rollNo}</td>
                    <td>{s.user?.name}</td>
                    <td>
                      <div className="btn-group flex-wrap" role="group" aria-label={`Status for ${s.user?.name}`}>
                        {STATUSES.map((st) => (
                          <button
                            key={st}
                            type="button"
                            className={`btn btn-sm hr-touch-toggle text-capitalize ${
                              marks[s._id] === st
                                ? st === 'absent'
                                  ? 'btn-danger'
                                  : st === 'present'
                                  ? 'btn-success'
                                  : 'btn-warning'
                                : 'btn-outline-secondary'
                            }`}
                            onClick={() => setMarks((prev) => ({ ...prev, [s._id]: st }))}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>
                      <input
                        className="form-control form-control-sm"
                        placeholder="Optional remark"
                        value={remarks[s._id] || ''}
                        onChange={(e) => setRemarks((prev) => ({ ...prev, [s._id]: e.target.value }))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="d-flex justify-content-end">
            <button
              type="button"
              className="btn btn-indigo px-4"
              disabled={submitMut.isPending}
              onClick={() => submitMut.mutate()}
            >
              {submitMut.isPending ? 'Saving...' : existingSession ? 'Update Attendance' : 'Submit Attendance'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
