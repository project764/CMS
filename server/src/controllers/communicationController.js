const { Message, Notification, User, CourseAssignment, Student, Parent, Teacher } = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { notifyUser } = require('../services/notificationService');

function makeThreadId(a, b, subject = '') {
  const pair = [String(a), String(b)].sort().join(':');
  return subject ? `${pair}:${subject.toLowerCase().trim()}` : pair;
}

async function listMessages(req, res, next) {
  try {
    const uid = req.user._id;
    const filter = { $or: [{ from: uid }, { to: uid }] };
    if (req.query.q) {
      filter.$and = [
        {
          $or: [
            { subject: new RegExp(req.query.q, 'i') },
            { body: new RegExp(req.query.q, 'i') },
          ],
        },
      ];
    }
    const messages = await Message.find(filter)
      .populate('from', 'name email role avatarUrl')
      .populate('to', 'name email role avatarUrl')
      .sort({ createdAt: 1 });
    return ok(res, messages);
  } catch (err) {
    return next(err);
  }
}

async function listMessageContacts(req, res, next) {
  try {
    let users = [];
    if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      const assigns = student
        ? await CourseAssignment.find({ class: student.class }).populate({
            path: 'teacher',
            populate: { path: 'user', select: 'name email role' },
          })
        : [];
      const seen = new Set();
      users = assigns
        .map((a) => a.teacher?.user)
        .filter((u) => u && !seen.has(String(u._id)) && seen.add(String(u._id)));
    } else if (req.user.role === 'parent') {
      const parent = await Parent.findOne({ user: req.user._id }).populate('children');
      const classIds = (parent?.children || []).map((c) => c.class);
      const assigns = await CourseAssignment.find({ class: { $in: classIds } }).populate({
        path: 'teacher',
        populate: { path: 'user', select: 'name email role' },
      });
      const seen = new Set();
      users = assigns
        .map((a) => a.teacher?.user)
        .filter((u) => u && !seen.has(String(u._id)) && seen.add(String(u._id)));
    } else if (req.user.role === 'teacher') {
      users = await User.find({
        isActive: true,
        role: { $in: ['student', 'parent', 'admin'] },
      }).select('name email role');
    } else {
      users = await User.find({ isActive: true, _id: { $ne: req.user._id } })
        .select('name email role')
        .limit(100);
    }

    if (users.length === 0) {
      users = await User.find({
        isActive: true,
        role: { $in: ['teacher', 'admin'] },
        _id: { $ne: req.user._id },
      }).select('name email role');
    }
    return ok(res, users);
  } catch (err) {
    return next(err);
  }
}

async function sendMessage(req, res, next) {
  try {
    const { to, subject = 'General', body, threadId } = req.body;
    const recipient = await User.findById(to);
    if (!recipient) return next(new AppError(404, 'NOT_FOUND', 'Recipient not found'));

    if ((req.user.role === 'student' || req.user.role === 'parent') && recipient.role !== 'teacher' && recipient.role !== 'admin') {
      return next(new AppError(403, 'FORBIDDEN', 'Students and parents can message teachers or admin'));
    }

    const msg = await Message.create({
      threadId: threadId || makeThreadId(req.user._id, to, subject),
      from: req.user._id,
      to,
      subject,
      body,
    });

    await notifyUser({
      userId: to,
      type: 'message',
      title: `New message from ${req.user.name}`,
      body: `${subject}: ${body.slice(0, 120)}`,
      link: '/messages',
    });

    const populated = await Message.findById(msg._id)
      .populate('from', 'name email role')
      .populate('to', 'name email role');

    return ok(res, populated, 'Message sent', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function markMessageRead(req, res, next) {
  try {
    const msg = await Message.findById(req.params.id);
    if (!msg) return next(new AppError(404, 'NOT_FOUND', 'Message not found'));
    if (String(msg.to) !== String(req.user._id) && String(msg.from) !== String(req.user._id)) {
      return next(new AppError(403, 'FORBIDDEN', 'Not part of this message'));
    }
    if (!msg.readAt) {
      msg.readAt = new Date();
      await msg.save();
    }
    return ok(res, msg, 'Message marked read');
  } catch (err) {
    return next(err);
  }
}

async function listNotifications(req, res, next) {
  try {
    const items = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);
    const unreadCount = await Notification.countDocuments({ user: req.user._id, readAt: null });
    return ok(res, { items, unreadCount });
  } catch (err) {
    return next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const item = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { readAt: new Date() },
      { new: true }
    );
    if (!item) return next(new AppError(404, 'NOT_FOUND', 'Notification not found'));
    return ok(res, item, 'Notification marked read');
  } catch (err) {
    return next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
    return ok(res, {}, 'All notifications marked read');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listMessages,
  listMessageContacts,
  sendMessage,
  markMessageRead,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
