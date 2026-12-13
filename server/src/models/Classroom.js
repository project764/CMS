const mongoose = require('mongoose');

const attendanceSessionSchema = new mongoose.Schema(
  {
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
    date: { type: Date, required: true },
    period: { type: Number, required: true, default: 1 },
    records: [
      {
        student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
        status: {
          type: String,
          enum: ['present', 'absent', 'late', 'excused'],
          required: true,
        },
        remark: { type: String, default: '' },
      },
    ],
    lockedAt: { type: Date },
  },
  { timestamps: true }
);
attendanceSessionSchema.index({ class: 1, subject: 1, date: 1, period: 1 }, { unique: true });
attendanceSessionSchema.index({ class: 1, date: 1 });

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    priority: { type: String, enum: ['normal', 'important', 'urgent'], default: 'normal' },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    audience: {
      type: {
        type: String,
        enum: ['all', 'class', 'students', 'parents'],
        default: 'all',
      },
      classes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Class' }],
    },
    attachments: [{ url: String, name: String, size: Number }],
    isPinned: { type: Boolean, default: false },
    publishAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);
announcementSchema.index({ 'audience.classes': 1, publishAt: -1 });

const assignmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
    dueDate: { type: Date, required: true },
    maxMarks: { type: Number, required: true, min: 1 },
    attachments: [{ url: String, name: String, size: Number }],
    rubric: [{ criterion: String, points: Number }],
  },
  { timestamps: true }
);

const submissionSchema = new mongoose.Schema(
  {
    assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    files: [{ url: String, name: String, size: Number }],
    text: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now },
    isLate: { type: Boolean, default: false },
    marks: { type: Number, default: null },
    feedback: { type: String, default: '' },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    gradedAt: { type: Date, default: null },
    status: { type: String, enum: ['submitted', 'graded'], default: 'submitted' },
  },
  { timestamps: true }
);
submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

const gradeSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    term: { type: String, required: true },
    assessmentType: {
      type: String,
      enum: ['assignment', 'quiz', 'mid-term', 'final', 'practical'],
      required: true,
    },
    title: { type: String, required: true },
    marksObtained: { type: Number, required: true, min: 0 },
    maxMarks: { type: Number, required: true, min: 1 },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    remarks: { type: String, default: '' },
  },
  { timestamps: true }
);
gradeSchema.index({ student: 1, subject: 1, term: 1 });

const termResultSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    term: { type: String, required: true },
    subjectResults: [
      {
        subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
        total: Number,
        grade: String,
        teacherComment: { type: String, default: '' },
      },
    ],
    overallAverage: { type: Number, default: 0 },
    overallGrade: { type: String, default: 'N/A' },
  },
  { timestamps: true }
);
termResultSchema.index({ student: 1, term: 1 }, { unique: true });

module.exports = {
  AttendanceSession: mongoose.model('AttendanceSession', attendanceSessionSchema),
  Announcement: mongoose.model('Announcement', announcementSchema),
  Assignment: mongoose.model('Assignment', assignmentSchema),
  Submission: mongoose.model('Submission', submissionSchema),
  Grade: mongoose.model('Grade', gradeSchema),
  TermResult: mongoose.model('TermResult', termResultSchema),
};
