import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { announcementApi, attendanceApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

export default function TeacherAnnouncements() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState('normal');
  const [audienceType, setAudienceType] = useState('all');
  const [classId, setClassId] = useState('');
  const [isPinned, setIsPinned] = useState(false);

  const { data: listRes, isLoading, error } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => announcementApi.list(),
  });

  const { data: coursesRes } = useQuery({
    queryKey: ['teacher-courses'],
    queryFn: attendanceApi.teacherCourses,
  });

  const createMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      const fd = new FormData();
      fd.append('title', title);
      fd.append('body', body);
      fd.append('priority', priority);
      fd.append('isPinned', String(isPinned));
      fd.append('audience', JSON.stringify({ type: audienceType, classes: classId ? [classId] : [] }));
      return announcementApi.create(fd);
    },
    onSuccess: () => {
      setTitle('');
      setBody('');
      qc.invalidateQueries({ queryKey: ['announcements'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: announcementApi.remove,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['announcements'] }),
  });

  const classes = Array.from(
    new Map((coursesRes?.data || []).map((c) => [c.class._id, c.class])).values()
  );

  return (
    <div>
      <PageHeader title="Announcements" subtitle="Publish updates to your classes, students, or parents." />
      <ErrorAlert error={error || createMut.error} />

      <div className="row g-4">
        <div className="col-lg-5">
          <div className="hr-card p-3">
            <h5 className="mb-3">New Announcement</h5>
            <form onSubmit={(e) => createMut.mutate(e)}>
              <div className="mb-2">
                <label className="form-label small">Title</label>
                <input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="mb-2">
                <label className="form-label small">Message</label>
                <textarea className="form-control" rows={4} value={body} onChange={(e) => setBody(e.target.value)} required />
              </div>
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <label className="form-label small">Priority</label>
                  <select className="form-select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                    <option value="normal">Normal</option>
                    <option value="important">Important</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div className="col-6">
                  <label className="form-label small">Audience</label>
                  <select className="form-select" value={audienceType} onChange={(e) => setAudienceType(e.target.value)}>
                    <option value="all">College-wide</option>
                    <option value="class">Specific Class</option>
                    <option value="students">Students Only</option>
                    <option value="parents">Parents Only</option>
                  </select>
                </div>
              </div>
              {audienceType !== 'all' && (
                <div className="mb-2">
                  <label className="form-label small">Class (optional)</label>
                  <select className="form-select" value={classId} onChange={(e) => setClassId(e.target.value)}>
                    <option value="">All my classes</option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="form-check mb-3">
                <input id="pinAnn" type="checkbox" className="form-check-input" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
                <label htmlFor="pinAnn" className="form-check-label small">Pin announcement</label>
              </div>
              <button type="submit" className="btn btn-indigo w-100" disabled={createMut.isPending}>
                Publish Announcement
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-7">
          {isLoading ? (
            <LoadingState />
          ) : (listRes?.data || []).length === 0 ? (
            <EmptyState title="No announcements published yet" />
          ) : (
            <div className="d-flex flex-column gap-3">
              {listRes.data.map((a) => (
                <div key={a._id} className="hr-card p-3">
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        {a.isPinned && <span className="badge badge-coral">Pinned</span>}
                        <span className="badge badge-indigo text-capitalize">{a.priority}</span>
                        <h6 className="mb-0">{a.title}</h6>
                      </div>
                      <p className="mb-1 small">{a.body}</p>
                      <small className="text-muted">
                        By {a.author?.name} • {new Date(a.publishAt).toLocaleDateString()}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => deleteMut.mutate(a._id)}
                    >
                      <i className="bi bi-trash" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
