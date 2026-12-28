const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  },
  { timestamps: true }
);

const classSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    course: { type: String, required: true, trim: true },
    semester: { type: Number, required: true, min: 1 },
    section: { type: String, required: true, trim: true },
    academicYear: { type: String, required: true, trim: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
    students: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
  },
  { timestamps: true }
);

const subjectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    credits: { type: Number, default: 3 },
  },
  { timestamps: true }
);

const courseAssignmentSchema = new mongoose.Schema(
  {
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
  },
  { timestamps: true }
);
courseAssignmentSchema.index({ teacher: 1, subject: 1, class: 1 }, { unique: true });

const timetableEntrySchema = new mongoose.Schema(
  {
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    period: { type: Number, default: 1 },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    room: { type: String, default: '' },
  },
  { timestamps: true }
);
timetableEntrySchema.index({ class: 1, dayOfWeek: 1, period: 1 });

const collegeSettingsSchema = new mongoose.Schema(
  {
    collegeName: { type: String, default: 'CampusOne Institute of Technology' },
    academicYear: { type: String, default: '2026-27' },
    currentTerm: { type: String, default: 'Fall 2026' },
    terms: { type: [String], default: ['Fall 2026', 'Spring 2027'] },
    attendanceThreshold: { type: Number, default: 75 },
    gradingScale: {
      type: [
        {
          grade: String,
          minPercent: Number,
          maxPercent: Number,
          gpa: Number,
        },
      ],
      default: [
        { grade: 'A+', minPercent: 90, maxPercent: 100, gpa: 10 },
        { grade: 'A', minPercent: 80, maxPercent: 89.99, gpa: 9 },
        { grade: 'B+', minPercent: 70, maxPercent: 79.99, gpa: 8 },
        { grade: 'B', minPercent: 60, maxPercent: 69.99, gpa: 7 },
        { grade: 'C', minPercent: 50, maxPercent: 59.99, gpa: 6 },
        { grade: 'D', minPercent: 40, maxPercent: 49.99, gpa: 5 },
        { grade: 'F', minPercent: 0, maxPercent: 39.99, gpa: 0 },
      ],
    },
    paymentGateway: { type: String, enum: ['simulator', 'razorpay'], default: 'simulator' },
    enabledPaymentMethods: { type: [String], default: ['upi', 'card', 'netbanking', 'wallet'] },
    blockReportCardIfFeesAbove: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = {
  Department: mongoose.model('Department', departmentSchema),
  Class: mongoose.model('Class', classSchema),
  Subject: mongoose.model('Subject', subjectSchema),
  CourseAssignment: mongoose.model('CourseAssignment', courseAssignmentSchema),
  TimetableEntry: mongoose.model('TimetableEntry', timetableEntrySchema),
  CollegeSettings: mongoose.model('CollegeSettings', collegeSettingsSchema),
};
