import { api } from './client';

const unwrap = (promise) => promise.then((r) => r.data);

export const authApi = {
  login: (payload) => unwrap(api.post('/auth/login', payload)),
  logout: () => unwrap(api.post('/auth/logout')),
  me: () => unwrap(api.get('/auth/me')),
  forgotPassword: (email) => unwrap(api.post('/auth/forgot-password', { email })),
  resetPassword: (payload) => unwrap(api.post('/auth/reset-password', payload)),
  changePassword: (payload) => unwrap(api.patch('/auth/change-password', payload)),
  updatePreferences: (payload) => unwrap(api.patch('/auth/preferences', payload)),
};

export const dashboardApi = {
  teacher: () => unwrap(api.get('/dashboard/teacher')),
  student: () => unwrap(api.get('/dashboard/student')),
  parent: (studentId) => unwrap(api.get('/dashboard/parent', { params: { studentId } })),
};

export const timetableApi = {
  list: (params) => unwrap(api.get('/timetable', { params })),
};

export const attendanceApi = {
  teacherCourses: () => unwrap(api.get('/attendance/teacher-courses')),
  newRoster: (params) => unwrap(api.get('/attendance/sessions/new', { params })),
  submitSession: (payload) => unwrap(api.post('/attendance/sessions', payload)),
  updateSession: (id, payload) => unwrap(api.put(`/attendance/sessions/${id}`, payload)),
  classHistory: (classId, params) => unwrap(api.get(`/attendance/class/${classId}`, { params })),
  studentSummary: (studentId) => unwrap(api.get(`/attendance/student/${studentId}`)),
  exportClassCsvUrl: (classId) => `/api/v1/attendance/class/${classId}?format=csv`,
};

export const announcementApi = {
  list: (params) => unwrap(api.get('/announcements', { params })),
  get: (id) => unwrap(api.get(`/announcements/${id}`)),
  create: (formData) => unwrap(api.post('/announcements', formData)),
  update: (id, payload) => unwrap(api.put(`/announcements/${id}`, payload)),
  remove: (id) => unwrap(api.delete(`/announcements/${id}`)),
};

export const assignmentApi = {
  list: (params) => unwrap(api.get('/assignments', { params })),
  get: (id) => unwrap(api.get(`/assignments/${id}`)),
  create: (formData) => unwrap(api.post('/assignments', formData)),
  submit: (id, formData) => unwrap(api.post(`/assignments/${id}/submissions`, formData)),
  submissions: (id) => unwrap(api.get(`/assignments/${id}/submissions`)),
  gradeSubmission: (submissionId, payload) => unwrap(api.patch(`/submissions/${submissionId}/grade`, payload)),
};

export const gradeApi = {
  create: (payload) => unwrap(api.post('/grades', payload)),
  update: (id, payload) => unwrap(api.put(`/grades/${id}`, payload)),
  byStudent: (studentId, params) => unwrap(api.get(`/grades/student/${studentId}`, { params })),
  reportCard: (studentId, term) => unwrap(api.get(`/report-card/student/${studentId}`, { params: { term } })),
  saveComment: (payload) => unwrap(api.post('/report-card/comments', payload)),
};

export const communicationApi = {
  messages: (params) => unwrap(api.get('/messages', { params })),
  contacts: () => unwrap(api.get('/messages/contacts')),
  sendMessage: (payload) => unwrap(api.post('/messages', payload)),
  markMessageRead: (id) => unwrap(api.patch(`/messages/${id}/read`)),
  notifications: () => unwrap(api.get('/notifications')),
  markNotificationRead: (id) => unwrap(api.patch(`/notifications/${id}/read`)),
  markAllNotificationsRead: () => unwrap(api.patch('/notifications/read-all')),
};

export const parentApi = {
  children: () => unwrap(api.get('/parent/children')),
  childSummary: (id) => unwrap(api.get(`/parent/children/${id}/summary`)),
};

export const feeApi = {
  categories: () => unwrap(api.get('/fees/categories')),
  createCategory: (payload) => unwrap(api.post('/fees/categories', payload)),
  structures: () => unwrap(api.get('/fees/structures')),
  createStructure: (payload) => unwrap(api.post('/fees/structures', payload)),
  createConcession: (payload) => unwrap(api.post('/fees/concessions', payload)),
  students: () => unwrap(api.get('/fees/students')),
  invoices: (params) => unwrap(api.get('/fees/invoices', { params })),
  generateBulk: (payload) => unwrap(api.post('/fees/invoices/generate', payload)),
  createSingleInvoice: (payload) => unwrap(api.post('/fees/invoices', payload)),
  adjustInvoice: (id, payload) => unwrap(api.patch(`/fees/invoices/${id}`, payload)),
  createOrder: (payload) => unwrap(api.post('/payments/orders', payload)),
  simulateCheckout: (payload) => unwrap(api.post('/payments/simulate', payload)),
  offlinePayment: (payload) => unwrap(api.post('/payments/offline', payload)),
  payments: (params) => unwrap(api.get('/payments', { params })),
  refund: (id, payload) => unwrap(api.post(`/payments/${id}/refund`, payload)),
  downloadReceiptBlob: (paymentId) => api.get(`/payments/${paymentId}/receipt`, { responseType: 'blob' }),
  collectionReport: (params) => unwrap(api.get('/reports/fees/collection', { params })),
  defaultersReport: (params) => unwrap(api.get('/reports/fees/defaulters', { params })),
  reconciliationReport: (params) => unwrap(api.get('/reports/fees/reconciliation', { params })),
};

export const libraryApi = {
  books: (params) => unwrap(api.get('/library/books', { params })),
  bookDetail: (id) => unwrap(api.get(`/library/books/${id}`)),
  categories: () => unwrap(api.get('/library/categories')),
  reserve: (bookId) => unwrap(api.post(`/library/books/${bookId}/reserve`)),
  cancelReservation: (id) => unwrap(api.delete(`/library/reservations/${id}`)),
  renewLoan: (id) => unwrap(api.post(`/library/loans/${id}/renew`)),
  myLibrary: () => unwrap(api.get('/library/me')),
  studentLibrary: (studentId) => unwrap(api.get(`/library/students/${studentId}`)),
  addWishlist: (bookId) => unwrap(api.post(`/library/wishlist/${bookId}`)),
  removeWishlist: (bookId) => unwrap(api.delete(`/library/wishlist/${bookId}`)),
  recommend: (bookId, subjectId) => unwrap(api.post(`/library/books/${bookId}/recommend`, { subjectId })),
  requestBook: (payload) => unwrap(api.post('/library/requests', payload)),
  createBook: (payload) => unwrap(api.post('/library/books', payload)),
  addCopy: (bookId, payload) => unwrap(api.post(`/library/books/${bookId}/copies`, payload)),
  importBooks: (csv) => unwrap(api.post('/library/books/import', { csv })),
  issueLoan: (payload) => unwrap(api.post('/library/loans', payload)),
  returnLoan: (id, payload) => unwrap(api.post(`/library/loans/${id}/return`, payload)),
  report: (type, params) => unwrap(api.get(`/library/reports/${type}`, { params })),
  settings: () => unwrap(api.get('/library/settings')),
  updateSettings: (payload) => unwrap(api.put('/library/settings', payload)),
};

export const adminApi = {
  users: (params) => unwrap(api.get('/admin/users', { params })),
  createUser: (payload) => unwrap(api.post('/admin/users', payload)),
  updateUser: (id, payload) => unwrap(api.patch(`/admin/users/${id}`, payload)),
  importUsers: (csv) => unwrap(api.post('/admin/users/import', { csv })),
  students: () => unwrap(api.get('/admin/students')),
  teachers: () => unwrap(api.get('/admin/teachers')),
  parents: () => unwrap(api.get('/admin/parents')),
  departments: () => unwrap(api.get('/admin/departments')),
  createDepartment: (payload) => unwrap(api.post('/admin/departments', payload)),
  classes: () => unwrap(api.get('/admin/classes')),
  createClass: (payload) => unwrap(api.post('/admin/classes', payload)),
  subjects: () => unwrap(api.get('/admin/subjects')),
  createSubject: (payload) => unwrap(api.post('/admin/subjects', payload)),
  linkParent: (payload) => unwrap(api.post('/admin/parent-links', payload)),
  courseAssignments: () => unwrap(api.get('/admin/course-assignments')),
  createCourseAssignment: (payload) => unwrap(api.post('/admin/course-assignments', payload)),
  createTimetable: (payload) => unwrap(api.post('/admin/timetable', payload)),
  updateTimetable: (id, payload) => unwrap(api.put(`/admin/timetable/${id}`, payload)),
  deleteTimetable: (id) => unwrap(api.delete(`/admin/timetable/${id}`)),
  settings: () => unwrap(api.get('/admin/settings')),
  updateSettings: (payload) => unwrap(api.put('/admin/settings', payload)),
  auditLogs: () => unwrap(api.get('/admin/audit-logs')),
};
