// routes/notifications.js
const express = require('express');
const store = require('../store');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/notifications -> current user's notifications, newest first
router.get('/', requireAuth, (req, res) => {
  const data = store.load();
  const notifications = data.notifications
    .filter((n) => n.user_id === req.user.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json(notifications);
});

// POST /api/notifications/:id/read -> mark one as read
router.post('/:id/read', requireAuth, (req, res) => {
  const data = store.load();
  const notification = data.notifications.find(
    (n) => n.id === parseInt(req.params.id, 10) && n.user_id === req.user.id
  );
  if (!notification) return res.status(404).json({ error: 'Notification not found.' });

  notification.read = true;
  store.save(data);
  res.json(notification);
});

// POST /api/notifications/read-all -> mark all of the current user's as read
router.post('/read-all', requireAuth, (req, res) => {
  const data = store.load();
  data.notifications.forEach((n) => {
    if (n.user_id === req.user.id) n.read = true;
  });
  store.save(data);
  res.json({ done: true });
});

module.exports = router;
