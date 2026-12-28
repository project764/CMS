import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ErrorAlert } from '../../components/CommonUI';

const DEMO_ACCOUNTS = [
  { label: 'Student', email: 'student@campusone.edu', sub: 'Aarav Sharma (CS-3A)', icon: 'bi-mortarboard' },
  { label: 'Teacher', email: 'teacher@campusone.edu', sub: 'Prof. Kulkarni', icon: 'bi-easel' },
  { label: 'Parent', email: 'parent@campusone.edu', sub: 'Vikram Sharma (2 kids)', icon: 'bi-people' },
  { label: 'Librarian', email: 'librarian@campusone.edu', sub: 'Kavita Joshi', icon: 'bi-book' },
  { label: 'Accounts', email: 'accounts@campusone.edu', sub: 'Suresh Menon', icon: 'bi-cash-stack' },
  { label: 'Admin', email: 'admin@campusone.edu', sub: 'Dr. Meera Nair', icon: 'bi-shield-check' },
];

const HOME_BY_ROLE = {
  teacher: '/teacher',
  student: '/student',
  parent: '/parent',
  admin: '/admin',
  librarian: '/librarian',
  accounts: '/accounts',
};

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const performLogin = async (loginEmail, loginPassword) => {
    setError(null);
    setSubmitting(true);
    try {
      const data = await login(loginEmail, loginPassword);
      if (data?.user?.mustChangePassword) {
        navigate('/force-change-password');
      } else {
        navigate(HOME_BY_ROLE[data?.user?.role] || '/');
      }
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    performLogin(email, password);
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="row g-4 w-100" style={{ maxWidth: 960 }}>
        <div className="col-lg-6">
          <div className="hr-card p-4 p-md-5 h-100">
            <div className="d-flex align-items-center gap-2 mb-3">
              <div
                className="rounded-3 d-flex align-items-center justify-content-center fw-bold text-white"
                style={{ width: 42, height: 42, background: 'linear-gradient(135deg, #4F46E5, #F97360)' }}
              >
                C
              </div>
              <div>
                <h4 className="mb-0">CampusOne CMS</h4>
                <small className="text-muted">College Management Portal</small>
              </div>
            </div>

            <ErrorAlert error={error} />

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label htmlFor="loginEmail" className="form-label">Email address</label>
                <input
                  id="loginEmail"
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="name@campusone.edu"
                />
              </div>
              <div className="mb-3">
                <label htmlFor="loginPassword" className="form-label">Password</label>
                <input
                  id="loginPassword"
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Enter your password"
                />
              </div>
              <div className="d-flex justify-content-between align-items-center mb-4">
                <Link to="/forgot-password" className="small text-decoration-none">
                  Forgot password?
                </Link>
              </div>
              <button type="submit" className="btn btn-indigo w-100 py-2" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="hr-card p-4 p-md-5 h-100">
            <span className="badge badge-indigo mb-2">Local Demo Quick Sign-In</span>
            <h5>Explore All 6 Roles</h5>
            <p className="text-muted small mb-3">
              Click any role below to sign in immediately using password <code>Password@123</code>.
            </p>
            <div className="row g-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <div key={acc.email} className="col-sm-6">
                  <button
                    type="button"
                    className="btn btn-outline-secondary w-100 text-start p-2 d-flex align-items-center gap-2"
                    disabled={submitting}
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('Password@123');
                      performLogin(acc.email, 'Password@123');
                    }}
                  >
                    <i className={`bi ${acc.icon} fs-5 text-primary`} aria-hidden="true" />
                    <div className="overflow-hidden">
                      <div className="fw-semibold small">{acc.label}</div>
                      <div className="text-muted text-truncate" style={{ fontSize: '0.75rem' }}>
                        {acc.sub}
                      </div>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
