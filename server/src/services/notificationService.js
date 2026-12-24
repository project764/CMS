const nodemailer = require('nodemailer');
const env = require('../config/env');
const logger = require('../config/logger');
const { Notification, User } = require('../models');

let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  if (!env.smtpHost || !env.smtpUser) return null;
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: { user: env.smtpUser, pass: env.smtpPass },
  });
  return transporter;
}

async function notifyUser({ userId, type, title, body, link = '', sendEmail = true }) {
  if (!userId) return null;
  const notification = await Notification.create({ user: userId, type, title, body, link });

  if (sendEmail && env.nodeEnv !== 'test') {
    const t = getTransporter();
    if (t) {
      const user = await User.findById(userId).select('email emailNotifications name');
      if (user && user.emailNotifications && user.email) {
        t.sendMail({
          from: env.smtpFrom,
          to: user.email,
          subject: `[CampusOne] ${title}`,
          text: body,
        }).catch((err) => logger.warn({ err, userId }, 'Email notification failed'));
      }
    }
  }

  return notification;
}

async function notifyUsers(userIds, payload) {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map(String))];
  return Promise.all(uniqueIds.map((userId) => notifyUser({ ...payload, userId })));
}

module.exports = { notifyUser, notifyUsers };
