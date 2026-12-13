const { Announcement, Student, Parent, User } = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { notifyUsers } = require('../services/notificationService');

async function createAnnouncement(req, res, next) {
  try {
    const attachments = (req.files || []).map((f) => ({
      url: `/uploads/${f.filename}`,
      name: f.originalname,
      size: f.size,
    }));

    const audience =
      typeof req.body.audience === 'string' ? JSON.parse(req.body.audience) : req.body.audience || { type: 'all', classes: [] };

    const item = await Announcement.create({
      title: req.body.title,
      body: req.body.body,
      priority: req.body.priority || 'normal',
      author: req.user._id,
      audience,
      attachments,
      isPinned: Boolean(req.body.isPinned === true || req.body.isPinned === 'true'),
      publishAt: req.body.publishAt ? new Date(req.body.publishAt) : new Date(),
    });

    // Notify targeted users if published immediately
    if (item.publishAt <= new Date()) {
      let targetUserIds = [];
      if (audience.type === 'all') {
        const users = await User.find({ isActive: true, _id: { $ne: req.user._id } }).select('_id');
        targetUserIds = users.map((u) => u._id);
      } else if (audience.classes?.length) {
        const students = await Student.find({ class: { $in: audience.classes } }).populate('parents', 'user');
        if (audience.type !== 'parents') {
          targetUserIds.push(...students.map((s) => s.user));
        }
        if (audience.type !== 'students') {
          students.forEach((s) => {
            (s.parents || []).forEach((p) => targetUserIds.push(p.user));
          });
        }
      }
      if (targetUserIds.length > 0) {
        await notifyUsers(targetUserIds, {
          type: 'announcement',
          title: `Announcement: ${item.title}`,
          body: item.body.slice(0, 140),
          link: '/announcements',
        });
      }
    }

    return ok(res, item, 'Announcement created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listAnnouncements(req, res, next) {
  try {
    const now = new Date();
    const baseFilter = { publishAt: { $lte: now } };

    if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      baseFilter.$or = [
        { 'audience.type': 'all' },
        { 'audience.type': 'students', 'audience.classes': { $size: 0 } },
        ...(student ? [{ 'audience.classes': student.class, 'audience.type': { $in: ['class', 'students'] } }] : []),
      ];
    } else if (req.user.role === 'parent') {
      const parent = await Parent.findOne({ user: req.user._id }).populate('children', 'class');
      const classIds = (parent?.children || []).map((c) => c.class);
      baseFilter.$or = [
        { 'audience.type': 'all' },
        { 'audience.type': 'parents', 'audience.classes': { $size: 0 } },
        ...(classIds.length ? [{ 'audience.classes': { $in: classIds }, 'audience.type': { $in: ['class', 'parents'] } }] : []),
      ];
    } else if (req.user.role === 'teacher') {
      baseFilter.$or = [{ author: req.user._id }, { 'audience.type': 'all' }, { 'audience.type': 'class' }];
    }

    if (req.query.priority) baseFilter.priority = req.query.priority;

    const items = await Announcement.find(baseFilter)
      .populate('author', 'name role')
      .populate('audience.classes', 'name')
      .sort({ isPinned: -1, publishAt: -1 });

    const enriched = items.map((doc) => {
      const obj = doc.toObject();
      obj.isRead = (doc.readBy || []).some((id) => String(id) === String(req.user._id));
      return obj;
    });

    return ok(res, enriched);
  } catch (err) {
    return next(err);
  }
}

async function getAnnouncement(req, res, next) {
  try {
    const item = await Announcement.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { readBy: req.user._id } },
      { new: true }
    )
      .populate('author', 'name role')
      .populate('audience.classes', 'name');
    if (!item) return next(new AppError(404, 'NOT_FOUND', 'Announcement not found'));
    return ok(res, item);
  } catch (err) {
    return next(err);
  }
}

async function updateAnnouncement(req, res, next) {
  try {
    const item = await Announcement.findById(req.params.id);
    if (!item) return next(new AppError(404, 'NOT_FOUND', 'Announcement not found'));
    if (req.user.role !== 'admin' && String(item.author) !== String(req.user._id)) {
      return next(new AppError(403, 'FORBIDDEN', 'Only author or Admin can edit'));
    }
    Object.assign(item, req.body);
    await item.save();
    return ok(res, item, 'Announcement updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteAnnouncement(req, res, next) {
  try {
    const item = await Announcement.findById(req.params.id);
    if (!item) return next(new AppError(404, 'NOT_FOUND', 'Announcement not found'));
    if (req.user.role !== 'admin' && String(item.author) !== String(req.user._id)) {
      return next(new AppError(403, 'FORBIDDEN', 'Only author or Admin can delete'));
    }
    await item.deleteOne();
    return ok(res, {}, 'Announcement deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAnnouncement,
  listAnnouncements,
  getAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
};
