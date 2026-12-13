import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { gradeApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, ErrorAlert, PageHeader, EmptyState } from '../../components/CommonUI';

export function GradeTrendChart({ trend = [] }) {
  if (!trend.length) return null;
  const w = 420;
  const h = 140;
  const pad = 28;
  const pts = trend.map((t, idx) => {
    const x = trend.length === 1 ? w / 2 : pad + (idx / (trend.length - 1)) * (w - pad * 2);
    const y = h - pad - ((t.average || 0) / 100) * (h - pad * 2);
    return { ...t, x, y };
  });
  const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-100" style={{ maxHeight: 160 }} role="img" aria-label="Grade trend chart">
      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="var(--hr-border)" />
      {pts.length > 1 && <polyline fill="none" stroke="#4F46E5" strokeWidth="3" points={polyline} />}
      {pts.map((p) => (
        <g key={p.term}>
          <circle cx={p.x} cy={p.y} r="5" fill="#F97360" />
          <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="11" fill="currentColor">
            {p.average}%
          </text>
          <text x={p.x} y={h - 8} textAnchor="middle" fontSize="10" fill="var(--hr-muted)">
            {p.term}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function StudentGrades() {
  const { profile } = useAuth();
  const [term, setTerm] = useState('Fall 2026');

  const { data, isLoading, error } = useQuery({
    queryKey: ['report-card', profile?._id, term],
    queryFn: () => gradeApi.reportCard(profile._id, term),
    enabled: Boolean(profile?._id),
  });

  if (isLoading) return <LoadingState text="Loading report card..." />;
  if (error) return <ErrorAlert error={error} />;

  const card = data?.data || { subjectResults: [], trend: [], overallAverage: 0, overallGrade: 'N/A' };

  return (
    <div>
      <PageHeader
        title="Report Card & Grades"
        subtitle="Term-wise subject grades, teacher remarks, and progression."
        actions={
          <select className="form-select form-select-sm" value={term} onChange={(e) => setTerm(e.target.value)}>
            <option value="Fall 2026">Fall 2026</option>
            <option value="Spring 2026">Spring 2026</option>
          </select>
        }
      />

      <div className="row g-4 mb-4">
        <div className="col-md-4">
          <div className="hr-card p-4 text-center h-100">
            <div className="text-muted small">Overall Grade ({card.term})</div>
            <div className="display-4 fw-bold text-primary my-1">{card.overallGrade}</div>
            <div className="fw-semibold">{card.overallAverage}% Average</div>
          </div>
        </div>
        <div className="col-md-8">
          <div className="hr-card p-3 h-100">
            <h6 className="mb-2">Grade Trend</h6>
            <GradeTrendChart trend={card.trend} />
          </div>
        </div>
      </div>

      <div className="hr-card p-3">
        <h5 className="mb-3">Subject Results</h5>
        {card.subjectResults.length === 0 ? (
          <EmptyState title="No grades entered for this term" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Score</th>
                  <th>Grade</th>
                  <th>Teacher Comment</th>
                </tr>
              </thead>
              <tbody>
                {card.subjectResults.map((s) => (
                  <tr key={s.subject?._id}>
                    <td>
                      <div className="fw-semibold">{s.subject?.name}</div>
                      <small className="text-muted">{s.subject?.code}</small>
                    </td>
                    <td>{s.total}% ({s.obtained}/{s.max})</td>
                    <td><span className="badge badge-indigo">{s.grade}</span></td>
                    <td className="small text-muted">{s.teacherComment || '-'}</td>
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
