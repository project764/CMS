import React, { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { attendanceApi, gradeApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader } from '../../components/CommonUI';

export default function TeacherGrades() {
  const [courseKey, setCourseKey] = useState('');
  const [term, setTerm] = useState('Fall 2026');
  const [assessmentType, setAssessmentType] = useState('mid-term');
  const [title, setTitle] = useState('Mid-Term Assessment');
  const [maxMarks, setMaxMarks] = useState(100);
  const [scores, setScores] = useState({});
  const [comments, setComments] = useState({});
  const [savedMsg, setSavedMsg] = useState('');

  const { data: coursesRes, isLoading } = useQuery({ queryKey: ['teacher-courses'], queryFn: attendanceApi.teacherCourses });
  const courses = coursesRes?.data || [];

  useEffect(() => {
    if (!courseKey && courses.length) setCourseKey(`${courses[0].class._id}|${courses[0].subject._id}`);
  }, [courses, courseKey]);

  const [classId, subjectId] = courseKey ? courseKey.split('|') : ['', ''];

  const { data: rosterRes } = useQuery({
    queryKey: ['grade-roster', classId, subjectId],
    queryFn: () => attendanceApi.newRoster({ class: classId, subject: subjectId }),
    enabled: Boolean(classId && subjectId),
  });

  const students = rosterRes?.data?.students || [];

  const saveMut = useMutation({
    mutationFn: async () => {
      const entries = students
        .filter((s) => scores[s._id] !== undefined && scores[s._id] !== '')
        .map((s) => ({
          studentId: s._id,
          subjectId,
          term,
          assessmentType,
          title,
          marksObtained: Number(scores[s._id]),
          maxMarks: Number(maxMarks),
        }));
      if (entries.length) await gradeApi.create(entries);
      for (const s of students) {
        if (comments[s._id]) {
          await gradeApi.saveComment({ studentId: s._id, subjectId, term, teacherComment: comments[s._id] });
        }
      }
    },
    onSuccess: () => setSavedMsg('Marks and term comments saved!'),
  });

  if (isLoading) return <LoadingState />;

  return (
    <div>
      <PageHeader title="Grade Entry" subtitle="Record assessment marks and term comments for report cards." />
      {savedMsg && <div className="alert alert-success py-2">{savedMsg}</div>}
      <ErrorAlert error={saveMut.error} />

      <div className="hr-card p-3 mb-4">
        <div className="row g-2">
          <div className="col-md-4">
            <label className="form-label small">Class & Subject</label>
            <select className="form-select" value={courseKey} onChange={(e) => setCourseKey(e.target.value)}>
              {courses.map((c) => (
                <option key={c._id} value={`${c.class._id}|${c.subject._id}`}>
                  {c.class.name} — {c.subject.code} {c.subject.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label small">Term</label>
            <input className="form-control" value={term} onChange={(e) => setTerm(e.target.value)} />
          </div>
          <div className="col-md-2">
            <label className="form-label small">Type</label>
            <select className="form-select" value={assessmentType} onChange={(e) => setAssessmentType(e.target.value)}>
              <option value="quiz">Quiz</option>
              <option value="assignment">Assignment</option>
              <option value="mid-term">Mid-Term</option>
              <option value="final">Final</option>
              <option value="practical">Practical</option>
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label small">Assessment</label>
            <input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="col-md-2">
            <label className="form-label small">Max Marks</label>
            <input type="number" className="form-control" value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} />
          </div>
        </div>
      </div>

      <div className="hr-card p-3">
        <div className="table-responsive">
          <table className="table align-middle">
            <thead>
              <tr>
                <th>Roll No</th>
                <th>Student</th>
                <th style={{ width: 140 }}>Marks (/{maxMarks})</th>
                <th>Report Card Comment</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s._id}>
                  <td className="fw-semibold">{s.rollNo}</td>
                  <td>{s.user?.name}</td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      max={maxMarks}
                      className="form-control form-control-sm"
                      value={scores[s._id] ?? ''}
                      onChange={(e) => setScores((p) => ({ ...p, [s._id]: e.target.value }))}
                    />
                  </td>
                  <td>
                    <input
                      className="form-control form-control-sm"
                      placeholder="Optional term comment"
                      value={comments[s._id] ?? ''}
                      onChange={(e) => setComments((p) => ({ ...p, [s._id]: e.target.value }))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="d-flex justify-content-end">
          <button type="button" className="btn btn-indigo" disabled={saveMut.isPending} onClick={() => saveMut.mutate()}>
            Save Marks & Comments
          </button>
        </div>
      </div>
    </div>
  );
}
