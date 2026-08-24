const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const Document = require('../models/Document');
const User = require('../models/User');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/documents';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${uuidv4()}${path.extname(file.originalname)}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
  allowedTypes.includes(file.mimetype) ? cb(null, true) : cb(new Error('Invalid file type'), false);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 20 * 1024 * 1024 } });

router.post('/upload', protect, upload.single('file'), async (req, res) => {
  try {
    const { patientId, title, description, type, isPrivate } = req.body;
    if (!patientId || !title || !req.file) {
      return res.status(400).json({ error: 'Patient ID, title and file required' });
    }
    const patient = await User.findOne({ where: { id: patientId, role: 'patient' } });
    if (!patient) return res.status(404).json({ error: 'Patient not found' });
    const document = await Document.create({
      userId: patientId,
      uploadedBy: req.user.id,
      title,
      description,
      type: type || 'other',
      filePath: req.file.path,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      isPrivate: isPrivate !== 'false'
    });
    const io = req.app.get('io');
    if (io) io.emit('document-uploaded', { patientId, documentId: document.id });
    res.status(201).json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/patient/:patientId', protect, async (req, res) => {
  try {
    const { patientId } = req.params;
    if (req.user.role === 'patient' && req.user.id !== patientId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const documents = await Document.findAll({
      where: { userId: patientId },
      order: [['createdAt', 'DESC']],
      include: [{ model: User, as: 'uploader', attributes: ['name'] }]
    });
    res.json(documents);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', protect, async (req, res) => {
  try {
    const document = await Document.findByPk(req.params.id);
    if (!document) return res.status(404).json({ error: 'Document not found' });
    if (req.user.role === 'patient' && req.user.id !== document.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    res.json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', protect, async (req, res) => {
  try {
    const document = await Document.findByPk(req.params.id);
    if (!document) return res.status(404).json({ error: 'Document not found' });
    if (req.user.role === 'patient' && req.user.id !== document.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (document.filePath && fs.existsSync(document.filePath)) {
      fs.unlinkSync(document.filePath);
    }
    await document.destroy();
    res.json({ message: 'Document deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;