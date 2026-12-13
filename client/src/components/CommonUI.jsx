import React from 'react';

export function LoadingState({ text = 'Loading...' }) {
  return (
    <div className="d-flex align-items-center justify-content-center py-5 text-muted gap-2" role="status">
      <div className="spinner-border spinner-border-sm text-primary" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

export function EmptyState({ icon = 'bi-inbox', title = 'Nothing here yet', subtitle = '' }) {
  return (
    <div className="hr-card p-4 text-center my-2">
      <i className={`bi ${icon} fs-2 text-muted mb-2 d-block`} aria-hidden="true" />
      <h6 className="mb-1">{title}</h6>
      {subtitle && <p className="text-muted small mb-0">{subtitle}</p>}
    </div>
  );
}

export function ErrorAlert({ error }) {
  if (!error) return null;
  const msg = error?.response?.data?.error?.message || error?.message || String(error);
  return (
    <div className="alert alert-danger d-flex align-items-center gap-2" role="alert">
      <i className="bi bi-exclamation-triangle-fill" aria-hidden="true" />
      <span>{msg}</span>
    </div>
  );
}

export function AttendanceRing({ percent = 0, threshold = 75, size = 96 }) {
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;
  const color = percent >= threshold ? '#4F46E5' : '#F97360';

  return (
    <div className="position-relative d-inline-flex align-items-center justify-content-center" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="var(--hr-border)" strokeWidth="8" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth="8"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="position-absolute fw-bold small">{percent}%</span>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div>
        <h3 className="mb-1">{title}</h3>
        {subtitle && <p className="text-muted mb-0 small">{subtitle}</p>}
      </div>
      {actions && <div className="d-flex gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function DrawerModal({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="hr-drawer-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="hr-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="d-flex justify-content-between align-items-center border-bottom pb-3 mb-3">
          <h5 className="mb-0">{title}</h5>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}
