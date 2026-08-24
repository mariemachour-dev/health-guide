const express = require('express');
const router = express.Router();
const { body, query } = require('express-validator');
const alertService = require('../services/alertService');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

/**
 * @swagger
 * /api/alerts:
 *   get:
 *     tags: [Health]
 *     summary: Get user's health alerts
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: level
 *         schema:
 *           type: string
 *           enum: [low, medium, high, critical]
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [bp, glucose, weight, heart_rate]
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: List of health alerts
 */
router.get('/', async (req, res) => {
  try {
    const alerts = await alertService.getUserAlerts(req.user.id, {
      level: req.query.level,
      type: req.query.type,
      limit: parseInt(req.query.limit) || 50
    });
    res.json(alerts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/alerts/unread-count:
 *   get:
 *     tags: [Health]
 *     summary: Get count of unread alerts
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread count
 */
router.get('/unread-count', async (req, res) => {
  try {
    const count = await alertService.getUnreadCount(req.user.id);
    res.json({ count });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/alerts/{id}/read:
 *   put:
 *     tags: [Health]
 *     summary: Mark alert as read
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Alert marked as read
 */
router.put('/:id/read', async (req, res) => {
  try {
    const alert = await alertService.markAsRead(req.params.id, req.user.id);
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    res.json({ message: 'Alert marked as read', alert });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/alerts/{id}/acknowledge:
 *   put:
 *     tags: [Health]
 *     summary: Acknowledge an alert
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Alert acknowledged
 */
router.put('/:id/acknowledge', async (req, res) => {
  try {
    const alert = await alertService.acknowledgeAlert(req.params.id, req.user.id);
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    res.json({ message: 'Alert acknowledged', alert });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/alerts/critical:
 *   get:
 *     tags: [Health]
 *     summary: Get all critical alerts (doctor only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of critical alerts
 */
router.get('/critical', async (req, res) => {
  try {
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }
    const alerts = await alertService.getCriticalAlerts();
    res.json(alerts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;