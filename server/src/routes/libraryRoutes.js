const express = require('express');
const ctrl = require('../controllers/libraryController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();
router.use(requireAuth);

router.get('/books', ctrl.listBooks);
router.get('/books/:id', ctrl.getBookDetail);
router.get('/categories', ctrl.getCategories);

router.post('/books/:id/reserve', requireRole('student'), ctrl.reserveBook);
router.delete('/reservations/:id', requireRole('student'), ctrl.cancelReservation);
router.post('/loans/:id/renew', requireRole('student', 'librarian', 'admin'), ctrl.renewLoan);
router.get('/me', requireRole('student'), ctrl.getMyLibrary);
router.get('/students/:studentId', requireRole('parent', 'librarian', 'admin'), ctrl.getStudentLibrary);

router.post('/wishlist/:bookId', requireRole('student'), ctrl.toggleWishlist);
router.delete('/wishlist/:bookId', requireRole('student'), ctrl.toggleWishlist);

router.post('/books/:id/recommend', requireRole('teacher', 'admin'), ctrl.recommendBook);
router.post('/requests', requireRole('teacher', 'admin'), ctrl.createBookRequest);

router.post('/books', requireRole('librarian', 'admin'), ctrl.createBook);
router.put('/books/:id', requireRole('librarian', 'admin'), ctrl.updateBook);
router.delete('/books/:id', requireRole('librarian', 'admin'), ctrl.deleteBook);
router.post('/books/import', requireRole('librarian', 'admin'), ctrl.importBooksCsv);

router.post('/books/:id/copies', requireRole('librarian', 'admin'), ctrl.addCopy);
router.put('/copies/:id', requireRole('librarian', 'admin'), ctrl.updateCopy);

router.post('/loans', requireRole('librarian', 'admin'), ctrl.issueLoan);
router.post('/loans/:id/return', requireRole('librarian', 'admin'), ctrl.returnLoan);

router.get('/reports/:type', requireRole('librarian', 'admin'), ctrl.libraryReports);
router.get('/settings', requireRole('librarian', 'admin'), ctrl.getSettings);
router.put('/settings', requireRole('admin', 'librarian'), ctrl.updateSettings);

module.exports = router;
