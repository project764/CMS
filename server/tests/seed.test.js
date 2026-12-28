require('./setup');
const { User, Student, Parent, Book, BookCopy, FeeInvoice, Assignment } = require('../src/models');
const { seedDemoData } = require('../src/seed/demoData');

describe('Demo Seed Data', () => {
  test('seeds all 6 roles and realistic operational data idempotently', async () => {
    await seedDemoData();
    await seedDemoData(); // second call must be idempotent

    const roles = await User.distinct('role');
    expect(roles.sort()).toEqual(['accounts', 'admin', 'librarian', 'parent', 'student', 'teacher']);

    const parentUser = await User.findOne({ email: 'parent@campusone.edu' });
    const parentProfile = await Parent.findOne({ user: parentUser._id });
    expect(parentProfile.children.length).toBe(2);

    expect(await Student.countDocuments()).toBeGreaterThanOrEqual(3);
    expect(await Book.countDocuments()).toBeGreaterThanOrEqual(8);
    expect(await BookCopy.countDocuments()).toBeGreaterThanOrEqual(16);
    expect(await FeeInvoice.countDocuments()).toBeGreaterThanOrEqual(4);
    expect(await Assignment.countDocuments()).toBeGreaterThanOrEqual(3);
  });
});
