const express = require('express');
const { z } = require('zod');
const ctrl = require('../controllers/communicationController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const messageRouter = express.Router();
messageRouter.use(requireAuth);
messageRouter.get('/', ctrl.listMessages);
messageRouter.get('/contacts', ctrl.listMessageContacts);
messageRouter.post(
  '/',
  validate(
    z.object({
      to: z.string().min(1),
      subject: z.string().optional(),
      body: z.string().min(1),
      threadId: z.string().optional(),
    })
  ),
  ctrl.sendMessage
);
messageRouter.patch('/:id/read', ctrl.markMessageRead);

const notificationRouter = express.Router();
notificationRouter.use(requireAuth);
notificationRouter.get('/', ctrl.listNotifications);
notificationRouter.patch('/read-all', ctrl.markAllNotificationsRead);
notificationRouter.patch('/:id/read', ctrl.markNotificationRead);

module.exports = { messageRouter, notificationRouter };
