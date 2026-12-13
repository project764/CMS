import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { assignmentApi, attendanceApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState, DrawerModal } from '../../components/CommonUI';

export default function TeacherAssignments() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseKey, setCourseKey] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
  const [maxMarks, setMaxMarks] = useState(25);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [gradingMarks, setGradingMarks] = useState({});
  const [gradingFeedback, setGradingFeedback] = useState({});

  const { data: coursesRes } = useQuery({ queryKey: ['teacher-courses'], queryFn: attendanceApi.teacherCourses });
  const { data: listRes, isLoading, error } = useQuery({
    queryKey: ['teacher-assignments'],
    queryFn: () => assignmentApi.list(),
  });

  const { data: subsRes, refetch: refetchSubs } = useQuery({
    queryKey: ['assignment-submissions', activeAssignment?._id],
    queryFn: () => assignmentApi.submissions(activeAssignment._id),
    enabled: Boolean(activeAssignment?._id),
  });

  const createMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      const [classId, subjectId] = (courseKey || `${courses[0]?.class._id}|${courses[0]?.subject._id}`).split('|');
      const fd = new FormData();
      fd.append('title', title);
      fd.append('description', description);
      fd.append('classId', classId);
      fd.append('subjectId', subjectId);
      fd.append('dueDate', dueDate);
      fd.append('maxMarks', String(maxMarks));
      return assignmentApi.create(fd);
    },
    onSuccess: () => {
      setTitle('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['teacher-assignments'] });
    },
  });

  const gradeMut = useMutation({
    mutationFn: ({ subId, marks, feedback }) => assignmentApi.gradeSubmission(subId, { marks, feedback }),
    onSuccess: () => refetchSubs(),
  });

  const courses = coursesRes?.data || [];
  const assignments = listRes?.data || [];

  return (
    <div>
      <PageHeader title="Assignments & Submissions" subtitle="Create homework, review submissions, and publish grades." />
      <ErrorAlert error={error || createMut.error || gradeMut.error} />

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="hr-card p-3">
            <h5 className="mb-3">Create Assignment</h5>
            <form onSubmit={(e) => createMut.mutate(e)}>
              <div className="mb-2">
                <label className="form-label small">Class & Subject</label>
                <select className="form-select" value={courseKey} onChange={(e) => setCourseKey(e.target.value)}>
                  {courses.map((c) => (
                    <option key={c._id} value={`${c.class._id}|${c.subject._id}`}>
                      {c.class.name} — {c.subject.code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label small">Title</label>
                <input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="mb-2">
                <label className="form-label small">Brief / Instructions</label>
                <textarea className="form-control" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="row g-2 mb-3">
                <div className="col-7">
                  <label className="form-label small">Due Date</label>
                  <input type="date" className="form-control" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
                </div>
                <div className="col-5">
                  <label className="form-label small">Max Marks</label>
                  <input type="number" className="form-control" value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} min={1} required />
                </div>
              </div>
              <button type="submit" className="btn btn-indigo w-100" disabled={!courses.length || createMut.isPending}>
                Create Assignment
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-8">
          {isLoading ? (
            <LoadingState />
          ) : assignments.length === 0 ? (
            <EmptyState title="No assignments created yet" />
          ) : (
            <div className="d-flex flex-column gap-3">
              {assignments.map((a) => (
                <div key={a._id} className="hr-card p-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div>
                    <div className="fw-bold">{a.title}</div>
                    <small className="text-muted">
                      {a.class?.name} • {a.subject?.code} • Due {new Date(a.dueDate).toLocaleDateString()} • Max {a.maxMarks}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => setActiveAssignment(a)}
                  >
                    Review Submissions
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <DrawerModal
        open={Boolean(activeAssignment)}
        title={`Submissions — ${activeAssignment?.title || ''}`}
        onClose={() => setActiveAssignment(null)}
      >
        {(subsRes?.data || []).length === 0 ? (
          <EmptyState title="No submissions yet" />
        ) : (
          subsRes.data.map((sub) => (
            <div key={sub._id} className="border rounded p-3 mb-3">
              <div className="d-flex justify-content-between mb-1">
                <strong>{sub.student?.user?.name} ({sub.student?.rollNo})</strong>
                <span className={`badge ${sub.isLate ? 'bg-warning text-dark' : 'badge-indigo'}`}>
                  {sub.isLate ? 'Late' : sub.status}
                </span>
              </div>
              <p className="small mb-2">{sub.text || 'File submission'}</p>
              {(sub.files || []).map((f) => (
                <a key={f.url} href={f.url} target="_blank" rel="noreferrer" className="d-block small mb-2">
                  <i className="bi bi-paperclip me-1" />{f.name}
                </a>
              ))}
              <div className="row g-2 align-items-center mt-2">
                <div className="col-4">
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    placeholder={`/${activeAssignment?.maxMarks}`}
                    value={gradingMarks[sub._id] ?? sub.marks ?? ''}
                    onChange={(e) => setGradingMarks((p) => ({ ...p, [sub._id]: e.target.value }))}
                  />
                </div>
                <div className="col-5">
                  <input
                    className="form-control form-control-sm"
                    placeholder="Feedback"
                    value={gradingFeedback[sub._id] ?? sub.feedback ?? ''}
                    onChange={(e) => setGradingFeedback((p) => ({ ...p, [sub._id]: e.target.value }))}
                  />
                </div>
                <div className="col-3">
                  <button
                    type="button"
                    className="btn btn-indigo btn-sm w-100"
                    onClick={() =>
                      gradeMut.mutate({
                        subId: sub._id,
                        marks: gradingMarks[sub._id] ?? sub.marks ?? 0,
                        feedback: gradingFeedback[sub._id] ?? sub.feedback ?? '',
                      })
                    }
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </DrawerModal>
    </div>
  );
}
