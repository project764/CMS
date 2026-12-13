const env = require('../config/env');
const {
  Book,
  BookCopy,
  BookLoan,
  BookReservation,
  LibrarySettings,
  FeeInvoice,
  FeeCategory,
  Student,
} = require('../models');
const { AppError } = require('../utils/apiResponse');
const { createLibraryFineInvoice } = require('./feeService');
const { notifyUsers } = require('./notificationService');

async function getLibrarySettings() {
  let settings = await LibrarySettings.findOne();
  if (!settings) settings = await LibrarySettings.create(env.libraryDefaults);
  return settings;
}

async function syncBookCounts(bookId) {
  const copies = await BookCopy.find({ book: bookId, status: { $ne: 'withdrawn' } });
  const totalCopies = copies.length;
  const availableCopies = copies.filter((c) => c.status === 'available').length;
  await Book.findByIdAndUpdate(bookId, { totalCopies, availableCopies });
  return { totalCopies, availableCopies };
}

function levenshtein(a, b) {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  const dp = Array.from({ length: s.length + 1 }, () => new Array(t.length + 1).fill(0));
  for (let i = 0; i <= s.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= t.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= s.length; i += 1) {
    for (let j = 1; j <= t.length; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[s.length][t.length];
}

function fuzzyMatchesQuery(book, query) {
  const q = query.toLowerCase().trim();
  const haystack = [book.title, book.subtitle, ...(book.authors || []), book.isbn10, book.isbn13, book.category, ...(book.tags || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  if (haystack.includes(q)) return true;

  const qTokens = q.split(/\s+/).filter(Boolean);
  const words = haystack.split(/[^a-z0-9]+/).filter(Boolean);
  return qTokens.every((qt) =>
    words.some((w) => w.includes(qt) || (qt.length >= 4 && levenshtein(qt, w) <= 2))
  );
}

async function enrichBooksAvailability(books) {
  if (!books.length) return [];
  const bookIds = books.map((b) => b._id);

  const [copies, activeLoans] = await Promise.all([
    BookCopy.find({ book: { $in: bookIds }, status: { $ne: 'withdrawn' } }),
    BookLoan.find({ book: { $in: bookIds }, status: { $in: ['issued', 'overdue'] } }).sort({ dueDate: 1 }),
  ]);

  const copyByBook = new Map();
  for (const c of copies) {
    const k = String(c.book);
    if (!copyByBook.has(k)) copyByBook.set(k, []);
    copyByBook.get(k).push(c);
  }

  const loanByBook = new Map();
  for (const l of activeLoans) {
    const k = String(l.book);
    if (!loanByBook.has(k)) loanByBook.set(k, l);
  }

  return books.map((b) => {
    const obj = b.toObject ? b.toObject() : { ...b };
    const bookCopies = copyByBook.get(String(b._id)) || [];
    const totalCopies = bookCopies.length;
    const availableCopies = bookCopies.filter((c) => c.status === 'available').length;
    const refCopies = bookCopies.filter((c) => c.status === 'reference').length;
    const issuedCopies = bookCopies.filter((c) => c.status === 'issued' || c.status === 'reserved').length;

    let availabilityStatus = 'unavailable';
    if (b.isReferenceOnly || (refCopies > 0 && availableCopies === 0 && issuedCopies === 0)) {
      availabilityStatus = 'reference_only';
    } else if (availableCopies > 0) {
      availabilityStatus = 'available';
    } else if (issuedCopies > 0) {
      availabilityStatus = 'all_issued';
    }

    const earliestLoan = loanByBook.get(String(b._id));
    return {
      ...obj,
      totalCopies,
      availableCopies,
      availabilityStatus,
      expectedReturnDate: availabilityStatus === 'all_issued' && earliestLoan ? earliestLoan.dueDate : null,
      copies: bookCopies,
    };
  });
}

async function searchBooks({ q, category, department, author, language, available, sort = 'relevance', page = 1, limit = 20 }) {
  const filter = {};
  if (category) filter.category = new RegExp(`^${category}$`, 'i');
  if (department) filter.department = new RegExp(`^${department}$`, 'i');
  if (language) filter.language = new RegExp(`^${language}$`, 'i');
  if (author) filter.authors = new RegExp(author, 'i');
  if (available === 'true') filter.availableCopies = { $gt: 0 };

  let sortOpt = { createdAt: -1 };
  if (sort === 'title') sortOpt = { title: 1 };
  else if (sort === 'newest') sortOpt = { year: -1, createdAt: -1 };
  else if (sort === 'popular') sortOpt = { borrowCount: -1 };

  let books;
  if (q && q.trim()) {
    const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regexFilter = {
      ...filter,
      $or: [
        { title: new RegExp(escaped, 'i') },
        { authors: new RegExp(escaped, 'i') },
        { isbn10: new RegExp(escaped, 'i') },
        { isbn13: new RegExp(escaped, 'i') },
        { category: new RegExp(escaped, 'i') },
        { publisher: new RegExp(escaped, 'i') },
        { tags: new RegExp(escaped, 'i') },
      ],
    };
    books = await Book.find(regexFilter).populate('recommendedFor', 'name code').sort(sortOpt);
    if (books.length === 0) {
      // Typo-tolerant fallback scan
      const candidates = await Book.find(filter).populate('recommendedFor', 'name code').sort(sortOpt).limit(500);
      books = candidates.filter((b) => fuzzyMatchesQuery(b, q));
    }
  } else {
    books = await Book.find(filter).populate('recommendedFor', 'name code').sort(sortOpt);
  }

  const total = books.length;
  const start = (Number(page) - 1) * Number(limit);
  const paged = books.slice(start, start + Number(limit));
  const enriched = await enrichBooksAvailability(paged);
  return { items: enriched, total, page: Number(page), limit: Number(limit) };
}

async function issueBookCopy({ rollNo, studentId, barcode, copyId, issuedBy }) {
  const settings = await getLibrarySettings();

  const student = studentId
    ? await Student.findById(studentId).populate('user', 'name')
    : await Student.findOne({ rollNo }).populate('user', 'name');
  if (!student) throw new AppError(404, 'NOT_FOUND', 'Student not found');

  const copy = copyId
    ? await BookCopy.findById(copyId)
    : await BookCopy.findOne({ barcode });
  if (!copy) throw new AppError(404, 'NOT_FOUND', 'Book copy not found');

  if (copy.status === 'reference') {
    throw new AppError(400, 'REFERENCE_ONLY', 'Reference copies cannot be issued');
  }

  // Check if copy is reserved specifically for this student
  let readyResv = null;
  if (copy.status === 'reserved') {
    readyResv = await BookReservation.findOne({
      book: copy.book,
      student: student._id,
      status: 'ready',
      $or: [{ assignedCopy: copy._id }, { assignedCopy: null }],
    });
    if (!readyResv) {
      throw new AppError(400, 'COPY_RESERVED', 'This copy is currently on hold for another student');
    }
  } else if (copy.status !== 'available') {
    throw new AppError(400, 'COPY_UNAVAILABLE', `Copy is currently ${copy.status}`);
  }

  const activeLoans = await BookLoan.find({ student: student._id, status: { $in: ['issued', 'overdue'] } });
  if (activeLoans.length >= settings.maxBooksPerStudent) {
    throw new AppError(400, 'BORROW_LIMIT_REACHED', `Maximum ${settings.maxBooksPerStudent} books allowed`);
  }

  const now = new Date();
  const hasOverdue = activeLoans.some((l) => l.status === 'overdue' || new Date(l.dueDate) < now);
  if (hasOverdue) {
    throw new AppError(400, 'OVERDUE_EXISTS', 'Student has overdue books; return them before issuing more');
  }

  const libCat = await FeeCategory.findOne({ code: 'LIBRARY' });
  if (libCat) {
    const unpaidLibInvoices = await FeeInvoice.find({
      student: student._id,
      status: { $in: ['unpaid', 'partial', 'overdue'] },
      'items.category': libCat._id,
    });
    const unpaidFines = unpaidLibInvoices.reduce((s, i) => s + i.balance, 0);
    if (unpaidFines > settings.blockIssueIfFinesAbove) {
      throw new AppError(
        400,
        'FINES_BLOCKED',
        `Unpaid library fines (INR ${unpaidFines}) exceed allowed limit (INR ${settings.blockIssueIfFinesAbove})`
      );
    }
  }

  const dueDate = new Date(Date.now() + settings.loanDays * 86400000);
  const loan = await BookLoan.create({
    copy: copy._id,
    book: copy.book,
    student: student._id,
    issuedBy,
    issuedAt: now,
    dueDate,
    status: 'issued',
  });

  copy.status = 'issued';
  await copy.save();

  if (readyResv) {
    readyResv.status = 'collected';
    await readyResv.save();
  }

  await Book.findByIdAndUpdate(copy.book, { $inc: { borrowCount: 1 } });
  await syncBookCounts(copy.book);

  return loan;
}

async function returnBookCopy({ loanId, barcode, receivedBy, markLost = false }) {
  const settings = await getLibrarySettings();
  let loan;
  if (loanId) {
    loan = await BookLoan.findById(loanId);
  } else if (barcode) {
    const copy = await BookCopy.findOne({ barcode });
    if (copy) {
      loan = await BookLoan.findOne({ copy: copy._id, status: { $in: ['issued', 'overdue'] } });
    }
  }
  if (!loan || !['issued', 'overdue'].includes(loan.status)) {
    throw new AppError(404, 'NOT_FOUND', 'Active loan not found');
  }

  const copy = await BookCopy.findById(loan.copy);
  const book = await Book.findById(loan.book);
  const now = new Date();

  let fineAmount = 0;
  if (markLost) {
    fineAmount = (copy?.price || 500) + 100;
    loan.status = 'lost';
    if (copy) {
      copy.status = 'lost';
      await copy.save();
    }
  } else {
    const msOverdue = now.getTime() - new Date(loan.dueDate).getTime();
    if (msOverdue > 0) {
      const days = Math.max(1, Math.floor(msOverdue / 86400000));
      fineAmount = Math.min(days * settings.finePerDay, settings.fineCap || 99999);
    }
    loan.status = 'returned';
  }

  loan.returnedAt = now;
  loan.receivedBy = receivedBy;
  loan.fineAmount = fineAmount;

  let fineInvoice = null;
  if (fineAmount > 0) {
    fineInvoice = await createLibraryFineInvoice(
      loan.student,
      fineAmount,
      `${markLost ? 'Lost Book Charge' : 'Library Overdue Fine'}: ${book?.title || 'Book'}`,
      receivedBy
    );
    loan.fineInvoice = fineInvoice._id;
  }
  await loan.save();

  let assignedReservation = null;
  if (!markLost && copy) {
    const nextWaiting = await BookReservation.findOne({
      book: loan.book,
      status: 'waiting',
    })
      .sort({ createdAt: 1 })
      .populate('student');

    if (nextWaiting) {
      copy.status = 'reserved';
      await copy.save();

      nextWaiting.status = 'ready';
      nextWaiting.readyAt = now;
      nextWaiting.holdUntil = new Date(now.getTime() + settings.reservationHoldHours * 3600000);
      nextWaiting.assignedCopy = copy._id;
      await nextWaiting.save();
      assignedReservation = nextWaiting;

      if (nextWaiting.student?.user) {
        await notifyUsers([nextWaiting.student.user], {
          type: 'library_reservation_ready',
          title: 'Reserved Book Ready for Pickup',
          body: `"${book?.title}" is ready at the library hold shelf for ${settings.reservationHoldHours} hours.`,
          link: '/library/me',
        });
      }
    } else {
      copy.status = 'available';
      await copy.save();
    }
  }

  await syncBookCounts(loan.book);
  return { loan, fineAmount, fineInvoice, assignedReservation };
}

module.exports = {
  getLibrarySettings,
  syncBookCounts,
  enrichBooksAvailability,
  searchBooks,
  issueBookCopy,
  returnBookCopy,
};
