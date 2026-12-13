const {
  Book,
  BookCopy,
  BookLoan,
  BookReservation,
  LibrarySettings,
  WishlistItem,
  BookRequest,
  Student,
  FeeInvoice,
} = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { assertStudentAccess } = require('../middleware/rbac');
const { parseCsvText, toCsv } = require('../utils/csv');
const { recordAudit } = require('../utils/auditLog');
const {
  getLibrarySettings,
  syncBookCounts,
  enrichBooksAvailability,
  searchBooks,
  issueBookCopy,
  returnBookCopy,
} = require('../services/libraryService');

async function listBooks(req, res, next) {
  try {
    const result = await searchBooks(req.query);
    return ok(res, result.items, '', {
      page: result.page,
      limit: result.limit,
      total: result.total,
    });
  } catch (err) {
    return next(err);
  }
}

async function getBookDetail(req, res, next) {
  try {
    const book = await Book.findById(req.params.id).populate('recommendedFor', 'name code');
    if (!book) return next(new AppError(404, 'NOT_FOUND', 'Book not found'));

    const [enriched] = await enrichBooksAvailability([book]);
    const similar = await Book.find({
      _id: { $ne: book._id },
      category: book.category,
    }).limit(4);
    const similarEnriched = await enrichBooksAvailability(similar);

    return ok(res, { ...enriched, similarBooks: similarEnriched });
  } catch (err) {
    return next(err);
  }
}

async function getCategories(req, res, next) {
  try {
    const [categories, departments] = await Promise.all([
      Book.distinct('category'),
      Book.distinct('department'),
    ]);
    return ok(res, { categories, departments });
  } catch (err) {
    return next(err);
  }
}

async function createBook(req, res, next) {
  try {
    const book = await Book.create({ ...req.body, addedBy: req.user._id });
    await recordAudit({
      actor: req.user._id,
      action: 'BOOK_CREATED',
      entity: 'Book',
      entityId: book._id,
      after: { title: book.title },
      ip: req.ip,
    });
    return ok(res, book, 'Book added', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function updateBook(req, res, next) {
  try {
    const book = await Book.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!book) return next(new AppError(404, 'NOT_FOUND', 'Book not found'));
    return ok(res, book, 'Book updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteBook(req, res, next) {
  try {
    await BookCopy.updateMany({ book: req.params.id }, { status: 'withdrawn' });
    await Book.findByIdAndDelete(req.params.id);
    return ok(res, {}, 'Book deleted');
  } catch (err) {
    return next(err);
  }
}

async function addCopy(req, res, next) {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return next(new AppError(404, 'NOT_FOUND', 'Book not found'));
    const copy = await BookCopy.create({
      book: book._id,
      accessionNo: req.body.accessionNo,
      barcode: req.body.barcode,
      status: book.isReferenceOnly ? 'reference' : req.body.status || 'available',
      location: req.body.location || { section: 'A', rack: '1', shelf: '1' },
      price: req.body.price || 500,
    });
    await syncBookCounts(book._id);
    return ok(res, copy, 'Book copy added', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function updateCopy(req, res, next) {
  try {
    const copy = await BookCopy.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!copy) return next(new AppError(404, 'NOT_FOUND', 'Copy not found'));
    await syncBookCounts(copy.book);
    return ok(res, copy, 'Copy updated');
  } catch (err) {
    return next(err);
  }
}

async function importBooksCsv(req, res, next) {
  try {
    const csvText = req.body.csv || (req.file ? req.file.buffer.toString('utf8') : '');
    if (!csvText) return next(new AppError(400, 'VALIDATION_ERROR', 'CSV content required'));
    const rows = parseCsvText(csvText);

    let importedTitles = 0;
    let importedCopies = 0;
    for (const row of rows) {
      const book = await Book.create({
        title: row.title,
        authors: (row.authors || '').split('|').map((s) => s.trim()).filter(Boolean),
        isbn13: row.isbn13 || row.isbn || '',
        category: row.category || 'General',
        department: row.department || 'General',
        publisher: row.publisher || '',
        year: row.year ? Number(row.year) : undefined,
        addedBy: req.user._id,
      });
      importedTitles += 1;

      const copiesCount = Math.max(1, Number(row.copies || 1));
      for (let i = 1; i <= copiesCount; i += 1) {
        const uniq = `${Date.now().toString(36)}-${importedTitles}-${i}`;
        await BookCopy.create({
          book: book._id,
          accessionNo: `ACC-${uniq}`,
          barcode: `BC-${uniq}`,
          status: 'available',
          location: {
            section: row.section || 'A',
            rack: row.rack || '1',
            shelf: row.shelf || '1',
          },
        });
        importedCopies += 1;
      }
      await syncBookCounts(book._id);
    }

    return ok(res, { importedTitles, importedCopies }, 'Catalog CSV imported');
  } catch (err) {
    return next(err);
  }
}

async function reserveBook(req, res, next) {
  try {
    const student = await Student.findOne({ user: req.user._id });
    if (!student) return next(new AppError(403, 'FORBIDDEN', 'Student profile required'));

    const book = await Book.findById(req.params.id);
    if (!book) return next(new AppError(404, 'NOT_FOUND', 'Book not found'));
    if (book.availableCopies > 0) {
      return next(new AppError(400, 'COPIES_AVAILABLE', 'Copies are currently available on the shelf'));
    }

    const existing = await BookReservation.findOne({
      book: book._id,
      student: student._id,
      status: { $in: ['waiting', 'ready'] },
    });
    if (existing) {
      return next(new AppError(409, 'ALREADY_RESERVED', 'You already have an active reservation for this title'));
    }

    const resv = await BookReservation.create({
      book: book._id,
      student: student._id,
      status: 'waiting',
    });

    return ok(res, resv, 'Reservation added to queue', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function cancelReservation(req, res, next) {
  try {
    const student = await Student.findOne({ user: req.user._id });
    const resv = await BookReservation.findOne({ _id: req.params.id, student: student?._id });
    if (!resv) return next(new AppError(404, 'NOT_FOUND', 'Reservation not found'));
    resv.status = 'cancelled';
    await resv.save();
    return ok(res, resv, 'Reservation cancelled');
  } catch (err) {
    return next(err);
  }
}

async function renewLoan(req, res, next) {
  try {
    const settings = await getLibrarySettings();
    const loan = await BookLoan.findById(req.params.id);
    if (!loan || loan.status !== 'issued') {
      return next(new AppError(400, 'NOT_RENEWABLE', 'Loan is not active'));
    }

    if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      if (!student || String(loan.student) !== String(student._id)) {
        return next(new AppError(403, 'FORBIDDEN', 'Cannot renew another student loan'));
      }
      if (new Date(loan.dueDate) < new Date()) {
        return next(new AppError(400, 'LOAN_OVERDUE', 'Overdue loans cannot be self-renewed'));
      }
      if (loan.renewals >= settings.maxRenewals) {
        return next(new AppError(400, 'RENEWAL_LIMIT_REACHED', 'Maximum renewal limit reached'));
      }
      const waiting = await BookReservation.exists({ book: loan.book, status: 'waiting' });
      if (waiting) {
        return next(new AppError(400, 'BOOK_RESERVED', 'Another student has reserved this book'));
      }
    }

    loan.dueDate = new Date(new Date(loan.dueDate).getTime() + settings.loanDays * 86400000);
    loan.renewals += 1;
    await loan.save();
    return ok(res, loan, 'Loan renewed');
  } catch (err) {
    return next(err);
  }
}

async function getMyLibrary(req, res, next) {
  try {
    const student = await Student.findOne({ user: req.user._id });
    if (!student) return ok(res, { loans: [], history: [], reservations: [], fines: [], wishlist: [] });

    const [loans, reservations, fines, wishlist] = await Promise.all([
      BookLoan.find({ student: student._id })
        .populate('book', 'title authors isbn13 coverUrl')
        .populate('copy', 'barcode accessionNo location')
        .sort({ issuedAt: -1 }),
      BookReservation.find({ student: student._id, status: { $in: ['waiting', 'ready'] } })
        .populate('book', 'title authors'),
      FeeInvoice.find({ student: student._id, notes: /Library/i }).sort({ createdAt: -1 }),
      WishlistItem.find({ student: student._id }).populate('book'),
    ]);

    const activeLoans = loans.filter((l) => ['issued', 'overdue'].includes(l.status));
    const history = loans.filter((l) => !['issued', 'overdue'].includes(l.status));

    return ok(res, {
      loans: activeLoans,
      history,
      reservations,
      fines,
      wishlist: wishlist.map((w) => w.book).filter(Boolean),
    });
  } catch (err) {
    return next(err);
  }
}

async function getStudentLibrary(req, res, next) {
  try {
    const student = await assertStudentAccess(req.user, req.params.studentId, {
      allowTeacher: false,
      allowLibrarian: true,
    });
    const [loans, reservations, fines] = await Promise.all([
      BookLoan.find({ student: student._id })
        .populate('book', 'title authors')
        .populate('copy', 'barcode location')
        .sort({ issuedAt: -1 }),
      BookReservation.find({ student: student._id, status: { $in: ['waiting', 'ready'] } }).populate('book', 'title'),
      FeeInvoice.find({ student: student._id, notes: /Library/i }),
    ]);
    return ok(res, { loans, reservations, fines });
  } catch (err) {
    return next(err);
  }
}

async function toggleWishlist(req, res, next) {
  try {
    const student = await Student.findOne({ user: req.user._id });
    if (!student) return next(new AppError(403, 'FORBIDDEN', 'Student profile required'));

    if (req.method === 'DELETE') {
      await WishlistItem.deleteOne({ student: student._id, book: req.params.bookId });
      return ok(res, { wishlisted: false }, 'Removed from wishlist');
    }
    await WishlistItem.findOneAndUpdate(
      { student: student._id, book: req.params.bookId },
      { student: student._id, book: req.params.bookId },
      { upsert: true, new: true }
    );
    return ok(res, { wishlisted: true }, 'Added to wishlist', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function issueLoan(req, res, next) {
  try {
    const loan = await issueBookCopy({
      ...req.body,
      issuedBy: req.user._id,
    });
    return ok(res, loan, 'Book issued', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function returnLoan(req, res, next) {
  try {
    const result = await returnBookCopy({
      loanId: req.params.id !== 'by-barcode' ? req.params.id : undefined,
      barcode: req.body?.barcode,
      receivedBy: req.user._id,
      markLost: Boolean(req.body?.markLost),
    });
    return ok(res, result, 'Book returned');
  } catch (err) {
    return next(err);
  }
}

async function recommendBook(req, res, next) {
  try {
    const book = await Book.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { recommendedFor: req.body.subjectId } },
      { new: true }
    );
    if (!book) return next(new AppError(404, 'NOT_FOUND', 'Book not found'));
    return ok(res, book, 'Book recommended for subject');
  } catch (err) {
    return next(err);
  }
}

async function createBookRequest(req, res, next) {
  try {
    const item = await BookRequest.create({ ...req.body, requestedBy: req.user._id });
    return ok(res, item, 'Acquisition request submitted', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function libraryReports(req, res, next) {
  try {
    const type = req.params.type;
    let rows = [];
    if (type === 'issued' || type === 'overdue') {
      const filter = { status: { $in: ['issued', 'overdue'] } };
      if (type === 'overdue') filter.dueDate = { $lt: new Date() };
      const loans = await BookLoan.find(filter)
        .populate('book', 'title isbn13')
        .populate('copy', 'barcode')
        .populate({ path: 'student', populate: { path: 'user', select: 'name' } })
        .sort({ dueDate: 1 });
      rows = loans.map((l) => ({
        rollNo: l.student?.rollNo || '',
        student: l.student?.user?.name || '',
        book: l.book?.title || '',
        barcode: l.copy?.barcode || '',
        issuedAt: new Date(l.issuedAt).toISOString().slice(0, 10),
        dueDate: new Date(l.dueDate).toISOString().slice(0, 10),
      }));
    } else if (type === 'popular') {
      const books = await Book.find().sort({ borrowCount: -1 }).limit(30);
      rows = books.map((b) => ({
        title: b.title,
        category: b.category,
        borrowCount: b.borrowCount,
        availableCopies: b.availableCopies,
        totalCopies: b.totalCopies,
      }));
    } else if (type === 'fines') {
      const finedLoans = await BookLoan.find({ fineAmount: { $gt: 0 } })
        .populate('book', 'title')
        .populate({ path: 'student', populate: { path: 'user', select: 'name' } });
      rows = finedLoans.map((l) => ({
        rollNo: l.student?.rollNo || '',
        student: l.student?.user?.name || '',
        book: l.book?.title || '',
        fineAmount: l.fineAmount,
        returnedAt: l.returnedAt ? new Date(l.returnedAt).toISOString().slice(0, 10) : '',
      }));
    }

    if (req.query.format === 'csv' && rows.length > 0) {
      const headers = Object.keys(rows[0]).map((k) => ({ key: k, label: k }));
      const csv = toCsv(headers, rows);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="library-${type}.csv"`);
      return res.send(csv);
    }

    return ok(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    const settings = await getLibrarySettings();
    return ok(res, settings);
  } catch (err) {
    return next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const settings = await getLibrarySettings();
    Object.assign(settings, req.body);
    await settings.save();
    return ok(res, settings, 'Library settings updated');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listBooks,
  getBookDetail,
  getCategories,
  createBook,
  updateBook,
  deleteBook,
  addCopy,
  updateCopy,
  importBooksCsv,
  reserveBook,
  cancelReservation,
  renewLoan,
  getMyLibrary,
  getStudentLibrary,
  toggleWishlist,
  issueLoan,
  returnLoan,
  recommendBook,
  createBookRequest,
  libraryReports,
  getSettings,
  updateSettings,
};
