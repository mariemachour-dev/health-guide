const express = require('express');
const router = express.Router();
const DoctorNote = require('../models/DoctorNote');
const { protect } = require('../middleware/authMiddleware');

const authMiddleware = (req, res, next) => {
  protect(req, res, next);
};

/**
 * @swagger
 * /api/doctor/notes/{patientId}:
 *   get:
 *     tags: [Doctor]
 *     summary: Get doctor notes for a patient
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: patientId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of doctor notes
 */
router.get('/notes/:patientId', authMiddleware, async (req, res, next) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const notes = await DoctorNote.findAll({
      where: { patientId: req.params.patientId, doctorId: req.user.id },
      order: [['createdAt', 'DESC']]
    });
    
    res.json(notes);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/doctor/notes:
 *   post:
 *     tags: [Doctor]
 *     summary: Add a doctor note for a patient
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - patientId
 *               - content
 *             properties:
 *               patientId:
 *                 type: string
 *               appointmentId:
 *                 type: string
 *               type:
 *                 type: string
 *                 enum: [general, diagnosis, treatment, follow_up, observation]
 *               content:
 *                 type: string
 *               isPinned:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Note created
 */
router.post('/notes', authMiddleware, async (req, res, next) => {
  const { patientId, content } = req.body;
  
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  
  if (!patientId || !uuidRegex.test(patientId)) {
    return res.status(400).json({ error: 'Patient ID must be a valid UUID' });
  }
  if (!content || typeof content !== 'string' || content.trim() === '') {
    return res.status(400).json({ error: 'Content is required' });
  }
  
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const note = await DoctorNote.create({
      patientId: req.body.patientId,
      doctorId: req.user.id,
      appointmentId: req.body.appointmentId,
      type: req.body.type || 'general',
      content: req.body.content,
      isPrivate: true,
      isPinned: req.body.isPinned || false
    });
    
    res.status(201).json({ message: 'Note added', note });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/doctor/notes/{noteId}:
 *   put:
 *     tags: [Doctor]
 *     summary: Update a doctor note
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: noteId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Note updated
 */
router.put('/notes/:noteId', authMiddleware, async (req, res, next) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const note = await DoctorNote.findOne({
      where: { id: req.params.noteId, doctorId: req.user.id }
    });
    
    if (!note) return res.status(404).json({ error: 'Note not found' });
    
    note.content = req.body.content || note.content;
    note.type = req.body.type || note.type;
    note.isPinned = req.body.isPinned !== undefined ? req.body.isPinned : note.isPinned;
    await note.save();
    
    res.json({ message: 'Note updated', note });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/doctor/notes/{noteId}:
 *   delete:
 *     tags: [Doctor]
 *     summary: Delete a doctor note
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: noteId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Note deleted
 */
router.delete('/notes/:noteId', authMiddleware, async (req, res, next) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const deleted = await DoctorNote.destroy({
      where: { id: req.params.noteId, doctorId: req.user.id }
    });
    
    if (!deleted) return res.status(404).json({ error: 'Note not found' });
    
    res.json({ message: 'Note deleted' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
