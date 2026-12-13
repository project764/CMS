const express = require('express');
const ctrl = require('../controllers/announcementController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { upload } = require('../middleware/upload');

const router = express.Router();

router.use(requireAuth);

router.post('/', requireRole('teacher', 'admin'), upload.array('attachments', 3), ctrl.createAnnouncement);
router.get('/', ctrl.listAnnouncements);
router.get('/:id', ctrl.getAnnouncement);
router.put('/:id', requireRole('teacher', 'admin'), ctrl.updateAnnouncement);
router.delete('/:id', requireRole('teacher', 'admin'), ctrl.deleteAnnouncement);

module.exports = router;
