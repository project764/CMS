import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute, RoleRedirect } from './routes/ProtectedRoute';
import AppLayout from './components/AppLayout';

import LoginPage from './pages/auth/LoginPage';
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  ForceChangePasswordPage,
} from './pages/auth/ResetPages';

import TeacherHome from './pages/teacher/TeacherHome';
import TeacherAttendance from './pages/teacher/TeacherAttendance';
import TeacherAnnouncements from './pages/teacher/TeacherAnnouncements';
import TeacherAssignments from './pages/teacher/TeacherAssignments';
import TeacherGrades from './pages/teacher/TeacherGrades';

import StudentHome from './pages/student/StudentHome';
import StudentAttendance from './pages/student/StudentAttendance';
import StudentAnnouncements from './pages/student/StudentAnnouncements';
import StudentAssignments from './pages/student/StudentAssignments';
import StudentGrades from './pages/student/StudentGrades';
import StudentProfile from './pages/student/StudentProfile';

import ParentHome from './pages/parent/ParentHome';
import ParentAcademics from './pages/parent/ParentAcademics';

import TimetablePage from './pages/shared/TimetablePage';
import MessagesPage from './pages/shared/MessagesPage';
import FeesPage from './pages/shared/FeesPage';

import LibraryCatalogPage from './pages/library/LibraryCatalogPage';
import BookDetailPage from './pages/library/BookDetailPage';
import MyLibraryPage from './pages/library/MyLibraryPage';

import LibrarianConsole from './pages/librarian/LibrarianConsole';
import AccountsConsole from './pages/accounts/AccountsConsole';
import AdminConsole from './pages/admin/AdminConsole';

function ShellRoute({ roles, children }) {
  return (
    <ProtectedRoute roles={roles}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RoleRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/force-change-password" element={<ForceChangePasswordPage />} />

      {/* Teacher */}
      <Route path="/teacher" element={<ShellRoute roles={['teacher']}><TeacherHome /></ShellRoute>} />
      <Route path="/teacher/attendance" element={<ShellRoute roles={['teacher']}><TeacherAttendance /></ShellRoute>} />
      <Route path="/teacher/announcements" element={<ShellRoute roles={['teacher']}><TeacherAnnouncements /></ShellRoute>} />
      <Route path="/teacher/assignments" element={<ShellRoute roles={['teacher']}><TeacherAssignments /></ShellRoute>} />
      <Route path="/teacher/grades" element={<ShellRoute roles={['teacher']}><TeacherGrades /></ShellRoute>} />

      {/* Student */}
      <Route path="/student" element={<ShellRoute roles={['student']}><StudentHome /></ShellRoute>} />
      <Route path="/student/attendance" element={<ShellRoute roles={['student']}><StudentAttendance /></ShellRoute>} />
      <Route path="/student/announcements" element={<ShellRoute roles={['student']}><StudentAnnouncements /></ShellRoute>} />
      <Route path="/student/assignments" element={<ShellRoute roles={['student']}><StudentAssignments /></ShellRoute>} />
      <Route path="/student/grades" element={<ShellRoute roles={['student']}><StudentGrades /></ShellRoute>} />
      <Route path="/student/profile" element={<ShellRoute roles={['student']}><StudentProfile /></ShellRoute>} />

      {/* Parent */}
      <Route path="/parent" element={<ShellRoute roles={['parent']}><ParentHome /></ShellRoute>} />
      <Route path="/parent/academics" element={<ShellRoute roles={['parent']}><ParentAcademics /></ShellRoute>} />

      {/* Shared */}
      <Route path="/timetable" element={<ShellRoute><TimetablePage /></ShellRoute>} />
      <Route path="/messages" element={<ShellRoute><MessagesPage /></ShellRoute>} />
      <Route path="/fees" element={<ShellRoute roles={['student', 'parent']}><FeesPage /></ShellRoute>} />

      {/* Library */}
      <Route path="/library" element={<ShellRoute><LibraryCatalogPage /></ShellRoute>} />
      <Route path="/library/books/:id" element={<ShellRoute><BookDetailPage /></ShellRoute>} />
      <Route path="/library/me" element={<ShellRoute roles={['student']}><MyLibraryPage /></ShellRoute>} />

      {/* Consoles */}
      <Route path="/librarian" element={<ShellRoute roles={['librarian', 'admin']}><LibrarianConsole /></ShellRoute>} />
      <Route path="/accounts" element={<ShellRoute roles={['accounts', 'admin']}><AccountsConsole /></ShellRoute>} />
      <Route path="/admin" element={<ShellRoute roles={['admin']}><AdminConsole /></ShellRoute>} />

      <Route path="*" element={<RoleRedirect />} />
    </Routes>
  );
}
