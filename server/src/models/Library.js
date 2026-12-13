const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    authors: { type: [String], default: [] },
    isbn10: { type: String, default: '', trim: true },
    isbn13: { type: String, default: '', trim: true },
    publisher: { type: String, default: '' },
    edition: { type: String, default: '' },
    year: { type: Number },
    language: { type: String, default: 'English' },
    category: { type: String, required: true, trim: true },
    department: { type: String, default: 'General' },
    tags: { type: [String], default: [] },
    description: { type: String, default: '' },
    coverUrl: { type: String, default: '' },
    pages: { type: Number },
    totalCopies: { type: Number, default: 0 },
    availableCopies: { type: Number, default: 0 },
    isReferenceOnly: { type: Boolean, default: false },
    recommendedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject' }],
    borrowCount: { type: Number, default: 0 },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
bookSchema.index({
  title: 'text',
  authors: 'text',
  isbn10: 'text',
  isbn13: 'text',
  tags: 'text',
  category: 'text',
});

const bookCopySchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    accessionNo: { type: String, required: true, unique: true, trim: true },
    barcode: { type: String, required: true, unique: true, trim: true },
    status: {
      type: String,
      enum: ['available', 'issued', 'reserved', 'reference', 'lost', 'damaged', 'withdrawn'],
      default: 'available',
    },
    location: {
      section: { type: String, default: 'A' },
      rack: { type: String, default: '1' },
      shelf: { type: String, default: '1' },
    },
    acquiredOn: { type: Date, default: Date.now },
    price: { type: Number, default: 500 },
    condition: { type: String, default: 'Good' },
  },
  { timestamps: true }
);
bookCopySchema.index({ book: 1, status: 1 });

const bookLoanSchema = new mongoose.Schema(
  {
    copy: { type: mongoose.Schema.Types.ObjectId, ref: 'BookCopy', required: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issuedAt: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    returnedAt: { type: Date, default: null },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    renewals: { type: Number, default: 0 },
    status: { type: String, enum: ['issued', 'returned', 'overdue', 'lost'], default: 'issued' },
    fineAmount: { type: Number, default: 0 },
    fineInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'FeeInvoice', default: null },
  },
  { timestamps: true }
);
bookLoanSchema.index({ student: 1, status: 1 });
bookLoanSchema.index({ dueDate: 1, status: 1 });

const bookReservationSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    status: {
      type: String,
      enum: ['waiting', 'ready', 'collected', 'expired', 'cancelled'],
      default: 'waiting',
    },
    readyAt: { type: Date, default: null },
    holdUntil: { type: Date, default: null },
    assignedCopy: { type: mongoose.Schema.Types.ObjectId, ref: 'BookCopy', default: null },
  },
  { timestamps: true }
);
bookReservationSchema.index({ book: 1, status: 1, createdAt: 1 });

const librarySettingsSchema = new mongoose.Schema(
  {
    loanDays: { type: Number, default: 14 },
    maxBooksPerStudent: { type: Number, default: 3 },
    maxRenewals: { type: Number, default: 1 },
    finePerDay: { type: Number, default: 2 },
    fineCap: { type: Number, default: 200 },
    reservationHoldHours: { type: Number, default: 48 },
    blockIssueIfFinesAbove: { type: Number, default: 100 },
  },
  { timestamps: true }
);

const wishlistItemSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  },
  { timestamps: true }
);
wishlistItemSchema.index({ student: 1, book: 1 }, { unique: true });

const bookRequestSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    author: { type: String, default: '' },
    isbn: { type: String, default: '' },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'acquired', 'declined'], default: 'pending' },
  },
  { timestamps: true }
);

module.exports = {
  Book: mongoose.model('Book', bookSchema),
  BookCopy: mongoose.model('BookCopy', bookCopySchema),
  BookLoan: mongoose.model('BookLoan', bookLoanSchema),
  BookReservation: mongoose.model('BookReservation', bookReservationSchema),
  LibrarySettings: mongoose.model('LibrarySettings', librarySettingsSchema),
  WishlistItem: mongoose.model('WishlistItem', wishlistItemSchema),
  BookRequest: mongoose.model('BookRequest', bookRequestSchema),
};
