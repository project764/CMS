import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { ErrorAlert } from '../../components/CommonUI';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await authApi.forgotPassword(email);
      setSent(res.data);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="hr-card p-4 p-md-5" style={{ maxWidth: 440, width: '100%' }}>
        <h4 className="mb-2">Forgot Password</h4>
        <p className="text-muted small mb-3">Enter your college email to receive a 30-minute reset link.</p>
        <ErrorAlert error={error} />
        {sent ? (
          <div className="alert alert-success small">
            Reset link generated.
            {sent.devResetToken && (
              <div className="mt-2">
                Dev reset token: <code>{sent.devResetToken}</code>{' '}
                <Link to={`/reset-password?token=${sent.devResetToken}`}>Open reset page</Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <input
              type="email"
              className="form-control mb-3"
              placeholder="you@campusone.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-indigo w-100">Send Reset Link</button>
          </form>
        )}
        <div className="mt-3 text-center">
          <Link to="/login" className="small">Back to sign in</Link>
        </div>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await authApi.resetPassword({ token, newPassword });
      setDone(true);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="hr-card p-4 p-md-5" style={{ maxWidth: 440, width: '100%' }}>
        <h4 className="mb-3">Reset Password</h4>
        <ErrorAlert error={error} />
        {done ? (
          <div className="alert alert-success">
            Password updated! <Link to="/login">Sign in now</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <input
              className="form-control mb-3"
              placeholder="Reset token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
            <input
              type="password"
              className="form-control mb-3"
              placeholder="New password (min 8 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
            />
            <button type="submit" className="btn btn-indigo w-100">Update Password</button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ForceChangePasswordPage() {
  const { refreshMe } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      await refreshMe();
      navigate('/');
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="hr-card p-4 p-md-5" style={{ maxWidth: 440, width: '100%' }}>
        <h4 className="mb-2">Change Temporary Password</h4>
        <p className="text-muted small mb-3">Your account requires a password update on first login.</p>
        <ErrorAlert error={error} />
        <form onSubmit={handleSubmit}>
          <input
            type="password"
            className="form-control mb-3"
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <input
            type="password"
            className="form-control mb-3"
            placeholder="New password (min 8 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
          />
          <button type="submit" className="btn btn-indigo w-100">Save Password & Continue</button>
        </form>
      </div>
    </div>
  );
}
