import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { authApi } from '../../api/services';
import { PageHeader, ErrorAlert } from '../../components/CommonUI';

export default function StudentProfile() {
  const { user, profile, refreshMe } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(null);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setErr(null);
    setMsg('');
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setMsg('Password updated successfully.');
    } catch (error) {
      setErr(error);
    }
  };

  const handleToggleEmail = async () => {
    await authApi.updatePreferences({ emailNotifications: !user?.emailNotifications });
    await refreshMe();
  };

  return (
    <div>
      <PageHeader title="Profile & Preferences" subtitle="Manage your account settings and theme." />

      <div className="row g-4">
        <div className="col-md-6">
          <div className="hr-card p-4 h-100">
            <h5>Student Details</h5>
            <dl className="row mb-0 mt-3 small">
              <dt className="col-4 text-muted">Name</dt><dd className="col-8">{user?.name}</dd>
              <dt className="col-4 text-muted">Email</dt><dd className="col-8">{user?.email}</dd>
              <dt className="col-4 text-muted">Roll No</dt><dd className="col-8">{profile?.rollNo}</dd>
              <dt className="col-4 text-muted">Class</dt><dd className="col-8">{profile?.class?.name}</dd>
              <dt className="col-4 text-muted">Semester</dt><dd className="col-8">{profile?.semester}</dd>
            </dl>
            <hr />
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="small fw-semibold">Theme ({theme})</span>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={toggleTheme}>
                Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
              </button>
            </div>
            <div className="form-check form-switch mt-3">
              <input
                id="emailNotifSwitch"
                type="checkbox"
                className="form-check-input"
                checked={Boolean(user?.emailNotifications)}
                onChange={handleToggleEmail}
              />
              <label htmlFor="emailNotifSwitch" className="form-check-label small">
                Receive email notifications
              </label>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="hr-card p-4 h-100">
            <h5>Change Password</h5>
            {msg && <div className="alert alert-success py-2 small">{msg}</div>}
            <ErrorAlert error={err} />
            <form onSubmit={handleChangePassword} className="mt-3">
              <div className="mb-2">
                <label className="form-label small">Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small">New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <button type="submit" className="btn btn-indigo">Update Password</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
