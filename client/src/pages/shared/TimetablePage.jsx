import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { timetableApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function TimetablePage() {
  const [view, setView] = useState('week');
  const todayDow = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState(todayDow === 6 ? 1 : todayDow);

  const { data, isLoading, error } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => timetableApi.list(),
  });

  if (isLoading) return <LoadingState text="Loading timetable..." />;
  if (error) return <ErrorAlert error={error} />;

  const entries = data?.data || [];
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  const toMin = (hhmm) => {
    const [h, m] = (hhmm || '00:00').split(':').map(Number);
    return h * 60 + m;
  };

  const visibleDays = view === 'day' ? [selectedDay] : [1, 2, 3, 4, 5];

  return (
    <div>
      <PageHeader
        title="Weekly Timetable"
        subtitle="Clock-aware lesson schedule with live current-lesson highlight."
        actions={
          <div className="btn-group btn-group-sm">
            <button type="button" className={`btn ${view === 'week' ? 'btn-indigo' : 'btn-outline-secondary'}`} onClick={() => setView('week')}>
              Week
            </button>
            <button type="button" className={`btn ${view === 'day' ? 'btn-indigo' : 'btn-outline-secondary'}`} onClick={() => setView('day')}>
              Day
            </button>
          </div>
        }
      />

      {view === 'day' && (
        <div className="d-flex gap-2 flex-wrap mb-3">
          {[1, 2, 3, 4, 5].map((d) => (
            <button
              key={d}
              type="button"
              className={`btn btn-sm ${selectedDay === d ? 'btn-indigo' : 'btn-outline-secondary'}`}
              onClick={() => setSelectedDay(d)}
            >
              {DAYS[d]}
            </button>
          ))}
        </div>
      )}

      {entries.length === 0 ? (
        <EmptyState icon="bi-calendar3" title="No timetable entries found" />
      ) : (
        <div className="row g-3">
          {visibleDays.map((d) => {
            const dayLessons = entries.filter((e) => e.dayOfWeek === d);
            return (
              <div key={d} className={view === 'day' ? 'col-12' : 'col-md-6 col-xl'}>
                <div className="hr-card p-3 h-100">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="mb-0">{DAYS[d]}</h6>
                    {d === todayDow && <span className="badge badge-coral">Today</span>}
                  </div>
                  {dayLessons.length === 0 ? (
                    <p className="text-muted small mb-0">No classes</p>
                  ) : (
                    dayLessons.map((l) => {
                      const isNow =
                        d === todayDow && nowMinutes >= toMin(l.startTime) && nowMinutes <= toMin(l.endTime);
                      return (
                        <div
                          key={l._id}
                          className={`p-2 rounded mb-2 border ${isNow ? 'border-primary bg-primary bg-opacity-10' : ''}`}
                        >
                          <div className="d-flex justify-content-between">
                            <strong className="small">{l.subject?.code}</strong>
                            <small className="text-muted">{l.startTime}-{l.endTime}</small>
                          </div>
                          <div className="small">{l.subject?.name}</div>
                          <small className="text-muted">
                            {l.class?.name} • {l.room || 'TBA'}
                          </small>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
