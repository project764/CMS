import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { announcementApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

export default function StudentAnnouncements() {
  const qc = useQueryClient();
  const [priority, setPriority] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['student-announcements', priority],
    queryFn: () => announcementApi.list(priority ? { priority } : undefined),
  });

  const markReadMut = useMutation({
    mutationFn: announcementApi.get,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student-announcements'] }),
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorAlert error={error} />;

  const items = data?.data || [];

  return (
    <div>
      <PageHeader
        title="Announcements"
        subtitle="Notice board updates for your class and college."
        actions={
          <select className="form-select form-select-sm" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="important">Important</option>
            <option value="normal">Normal</option>
          </select>
        }
      />

      {items.length === 0 ? (
        <EmptyState icon="bi-megaphone" title="No announcements" />
      ) : (
        <div className="d-flex flex-column gap-3">
          {items.map((a) => (
            <div key={a._id} className={`hr-card p-3 ${!a.isRead ? 'border-primary' : ''}`}>
              <div className="d-flex justify-content-between align-items-start gap-2">
                <div>
                  <div className="d-flex gap-2 align-items-center mb-1">
                    {a.isPinned && <span className="badge badge-coral">Pinned</span>}
                    <span className="badge badge-indigo text-capitalize">{a.priority}</span>
                    {!a.isRead && <span className="badge bg-primary">New</span>}
                  </div>
                  <h5>{a.title}</h5>
                  <p className="mb-2">{a.body}</p>
                  <small className="text-muted">
                    {a.author?.name} • {new Date(a.publishAt).toLocaleDateString()}
                  </small>
                </div>
                {!a.isRead && (
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => markReadMut.mutate(a._id)}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
