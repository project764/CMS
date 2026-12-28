import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { communicationApi, authApi } from '../api/services';

const NAV_BY_ROLE = {
  teacher: [
    { to: '/teacher', label: 'Home', icon: 'bi-house-door', end: true },
    { to: '/teacher/attendance', label: 'Take Attendance', icon: 'bi-check2-square' },
    { to: '/teacher/announcements', label: 'Announcements', icon: 'bi-megaphone' },
    { to: '/teacher/assignments', label: 'Assignments', icon: 'bi-journal-text' },
    { to: '/teacher/grades', label: 'Grades', icon: 'bi-award' },
    { to: '/timetable', label: 'Timetable', icon: 'bi-calendar3' },
    { to: '/messages', label: 'Messages', icon: 'bi-chat-dots' },
    { to: '/library', label: 'Library Catalog', icon: 'bi-book' },
  ],
  student: [
    { to: '/student', label: 'Home', icon: 'bi-house-door', end: true },
    { to: '/student/attendance', label: 'Attendance', icon: 'bi-calendar-check' },
    { to: '/student/announcements', label: 'Announcements', icon: 'bi-megaphone' },
    { to: '/student/assignments', label: 'Assignments', icon: 'bi-journal-check' },
    { to: '/student/grades', label: 'Report Card', icon: 'bi-graph-up' },
    { to: '/timetable', label: 'Timetable', icon: 'bi-calendar3' },
    { to: '/fees', label: 'Fees & Payments', icon: 'bi-credit-card' },
    { to: '/library', label: 'Library Catalog', icon: 'bi-search' },
    { to: '/library/me', label: 'My Library', icon: 'bi-bookmark-heart' },
    { to: '/messages', label: 'Messages', icon: 'bi-chat-dots' },
    { to: '/student/profile', label: 'Profile', icon: 'bi-person-circle' },
  ],
  parent: [
    { to: '/parent', label: 'Home', icon: 'bi-house-door', end: true },
    { to: '/parent/academics', label: 'Grades & Attendance', icon: 'bi-bar-chart-line' },
    { to: '/fees', label: 'Fees & Payments', icon: 'bi-credit-card' },
    { to: '/library', label: 'Library Catalog', icon: 'bi-book' },
    { to: '/messages', label: 'Contact Teacher', icon: 'bi-chat-dots' },
  ],
  admin: [
    { to: '/admin', label: 'Admin Console', icon: 'bi-shield-lock', end: true },
    { to: '/accounts', label: 'Finance & Fees', icon: 'bi-cash-coin' },
    { to: '/librarian', label: 'Library Desk', icon: 'bi-journal-bookmark' },
    { to: '/library', label: 'Library Catalog', icon: 'bi-book' },
    { to: '/timetable', label: 'Timetable', icon: 'bi-calendar3' },
    { to: '/messages', label: 'Messages', icon: 'bi-chat-dots' },
  ],
  librarian: [
    { to: '/librarian', label: 'Circulation Desk', icon: 'bi-upc-scan', end: true },
    { to: '/library', label: 'Library Catalog', icon: 'bi-book' },
    { to: '/messages', label: 'Messages', icon: 'bi-chat-dots' },
  ],
  accounts: [
    { to: '/accounts', label: 'Fee Structures & Invoices', icon: 'bi-receipt', end: true },
    { to: '/messages', label: 'Messages', icon: 'bi-chat-dots' },
  ],
};

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || [];

  const { data: notifRes } = useQuery({
    queryKey: ['notifications'],
    queryFn: communicationApi.notifications,
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const markReadMut = useMutation({
    mutationFn: (id) => (id === 'all' ? communicationApi.markAllNotificationsRead() : communicationApi.markNotificationRead(id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const handleToggleTheme = async () => {
    const next = theme === 'light' ? 'dark' : 'light';
    toggleTheme();
    try {
      await authApi.updatePreferences({ themePreference: next });
    } catch {
      // ignore offline preference sync
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const unreadCount = notifRes?.data?.unreadCount || 0;
  const notifs = notifRes?.data?.items || [];

  const SidebarContent = () => (
    <>
      <div className="d-flex align-items-center gap-2 px-2 mb-4">
        <div
          className="rounded-3 d-flex align-items-center justify-content-center fw-bold text-white"
          style={{ width: 38, height: 38, background: 'linear-gradient(135deg, #4F46E5, #F97360)' }}
        >
          C
        </div>
        <div>
          <div className="fw-bold text-white lh-1">CampusOne</div>
          <small className="text-white-50 text-capitalize">{user?.role} Portal</small>
        </div>
      </div>
      <nav className="d-flex flex-column gap-1 flex-grow-1" aria-label="Main navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileMenu(false)}
            className={({ isActive }) => `hr-nav-link ${isActive ? 'active' : ''}`}
          >
            <i className={`bi ${item.icon}`} aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="pt-3 border-top border-secondary border-opacity-25">
        <button type="button" className="btn btn-outline-light btn-sm w-100" onClick={handleLogout}>
          <i className="bi bi-box-arrow-right me-1" /> Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="hr-shell">
      <aside className="hr-sidebar desktop-only">
        <SidebarContent />
      </aside>

      {mobileMenu && (
        <div className="hr-drawer-backdrop d-lg-none" onClick={() => setMobileMenu(false)}>
          <aside className="hr-sidebar" style={{ height: '100%' }} onClick={(e) => e.stopPropagation()}>
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="hr-main">
        <header className="hr-topbar">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              aria-label="Open menu"
              onClick={() => setMobileMenu(true)}
            >
              <i className="bi bi-list fs-5" />
            </button>
            <span className="fw-semibold d-none d-sm-inline">CampusOne Institute of Technology</span>
          </div>

          <div className="d-flex align-items-center gap-2 position-relative">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              aria-label="Toggle theme"
              onClick={handleToggleTheme}
            >
              <i className={`bi ${theme === 'dark' ? 'bi-sun' : 'bi-moon-stars'}`} />
            </button>

            <button
              type="button"
              className="btn btn-outline-secondary btn-sm position-relative"
              aria-label="Notifications"
              onClick={() => setNotifOpen((o) => !o)}
            >
              <i className="bi bi-bell" />
              {unreadCount > 0 && (
                <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="hr-card p-3 position-absolute end-0 top-100 mt-2 shadow"
                style={{ width: 320, maxHeight: 380, overflowY: 'auto', zIndex: 50 }}
              >
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <strong className="small">Notifications</strong>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0"
                      onClick={() => markReadMut.mutate('all')}
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifs.length === 0 ? (
                  <p className="text-muted small mb-0">No notifications yet.</p>
                ) : (
                  notifs.map((n) => (
                    <div
                      key={n._id}
                      className={`p-2 rounded mb-1 small ${n.readAt ? 'opacity-75' : 'bg-primary bg-opacity-10'}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        if (!n.readAt) markReadMut.mutate(n._id);
                        setNotifOpen(false);
                        if (n.link) navigate(n.link);
                      }}
                    >
                      <div className="fw-semibold">{n.title}</div>
                      <div className="text-muted">{n.body}</div>
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="d-flex align-items-center gap-2 ps-2 border-start">
              <div className="text-end d-none d-sm-block">
                <div className="small fw-semibold lh-1">{user?.name}</div>
                <small className="text-muted text-capitalize">{user?.role}</small>
              </div>
            </div>
          </div>
        </header>

        <main className="container-fluid p-3 p-md-4 flex-grow-1">{children}</main>
      </div>
    </div>
  );
}
