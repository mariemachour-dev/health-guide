const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const Prescription = require('../models/Prescription');
const AIReport = require('../models/AIReport');
const User = require('../models/User');
const ChatSession = require('../models/ChatSession');
const ChatMessage = require('../models/ChatMessage');
const { Op } = require('sequelize');
const { sequelize } = require('../config/db');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/chat-images');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

router.use(protect);

router.get('/chat/test', async (req, res) => {
  res.json({ userId: req.user.id, role: req.user.role });
});

router.get('/prescriptions', async (req, res) => {
  try {
    const prescriptions = await Prescription.findAll({
      where: { patientId: req.user.id },
      include: [{ model: User, as: 'doctor', attributes: ['id', 'name', 'specialty'] }],
      order: [['createdAt', 'DESC']]
    });
    res.json(prescriptions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/ai-reports', async (req, res) => {
  try {
    const riskOrder = ['critical', 'high', 'moderate', 'low', null];
    const reports = await AIReport.findAll({
      where: { userId: req.user.id },
      order: [
        ['riskLevel', 'ASC'],
        ['createdAt', 'DESC']
      ],
      limit: 50
    });
    const sorted = reports.sort((a, b) => {
      const aIdx = riskOrder.indexOf(a.riskLevel);
      const bIdx = riskOrder.indexOf(b.riskLevel);
      if (aIdx !== bIdx) return aIdx - bIdx;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    res.json(sorted);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/doctor-feedback', async (req, res) => {
  try {
    const reportsWithFeedback = await AIReport.findAll({
      where: {
        userId: req.user.id,
        reviewedByDoctor: true
      },
      attributes: ['id', 'prediction', 'doctorNotes', 'reviewedByDoctor', 'createdAt', 'riskLevel'],
      order: [['createdAt', 'DESC']],
      limit: 20
    });
    res.json(reportsWithFeedback);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/my-doctors', async (req, res) => {
  try {
    const appointments = await require('../models/Appointment').findAll({
      where: { userId: req.user.id, status: 'completed' },
      attributes: ['doctorId'],
      group: ['doctorId']
    });
    const doctorIds = appointments.map(a => a.doctorId);
    if (doctorIds.length === 0) return res.json([]);
    const doctors = await User.findAll({
      where: { id: { [Op.in]: doctorIds }, role: 'doctor' },
      attributes: ['id', 'name', 'email', 'specialty', 'profilePicture']
    });
    res.json(doctors);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/chat/start', async (req, res) => {
  try {
    const { doctorId } = req.body;
    console.log('Chat start - doctorId:', doctorId);
    console.log('Chat start - user:', req.user?.id, req.user?.role);
    
    if (!doctorId) {
      return res.status(400).json({ error: 'Doctor ID is required' });
    }
    
    const doctor = await User.findOne({ 
      where: { id: doctorId, role: 'doctor' }
    });
    console.log('Chat start - doctor found:', doctor?.id, doctor?.name);
    
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }
    
    const existing = await ChatSession.findOne({
      where: { userId: req.user.id, doctorId }
    });
    if (existing) {
      console.log('Chat start - existing session:', existing.id);
      return res.json(existing);
    }
    
    const session = await ChatSession.create({
      userId: req.user.id,
      doctorId,
      title: `Consultation with Dr. ${doctor.name}`,
      category: 'follow-up'
    });
    console.log('Chat start - new session created:', session.id);
    
    res.status(201).json(session);
  } catch (error) {
    console.error('Chat start error:', error);
    console.error('Error name:', error.name);
    console.error('Error parent:', error.parent);
    console.error('Error original:', error.original);
    res.status(500).json({ error: error.message, name: error.name, parent: error.parent?.message, original: error.original?.code });
  }
});

router.get('/chat/conversations', async (req, res) => {
  try {
    console.log('Loading chat sessions for user:', req.user.id)
    const sessions = await ChatSession.findAll({
      where: { userId: req.user.id },
      include: [{ model: User, as: 'doctor', attributes: ['id', 'name', 'specialty'] }],
      order: [['createdAt', 'DESC']]
    });
    console.log('Chat sessions found:', sessions.length)
    res.json(sessions);
  } catch (error) {
    console.error('Chat conversations error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/chat/doctor/:doctorId', async (req, res) => {
  try {
    console.log('Loading messages - user:', req.user.id, 'doctor:', req.params.doctorId);
    console.log('User ID type:', typeof req.user.id);
    console.log('Doctor ID type:', typeof req.params.doctorId);
    
    // Try without include first to see if that's causing the issue
    const session = await ChatSession.findOne({
      where: { userId: req.user.id, doctorId: req.params.doctorId }
    });
    console.log('Found session:', session ? session.id : null);
    if (!session) return res.status(404).json({ error: 'No conversation found with this doctor' });
    
    const messages = await ChatMessage.findAll({
      where: { sessionId: session.id },
      order: [['timestamp', 'ASC']]
    });
    console.log('Found messages:', messages.length);
    res.json({ session, messages });
  } catch (error) {
    console.error('Error loading messages:', error);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: error.message, stack: error.stack });
  }
});

router.post('/chat/doctor/:sessionId/message', async (req, res) => {
  try {
    console.log('Sending message - session:', req.params.sessionId, 'user:', req.user.id);
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required' });
    const session = await ChatSession.findOne({
      where: { id: req.params.sessionId, userId: req.user.id }
    });
    console.log('Found session:', session?.id);
    if (!session) return res.status(404).json({ error: 'Conversation not found' });
    
    const newMessage = await ChatMessage.create({
      sessionId: session.id,
      sender: 'user',
      message: message
    });
    console.log('Created message:', newMessage.id);
    res.json({ success: true, message: newMessage });
  } catch (error) {
    console.error('Error sending message:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: error.message, stack: error.stack });
  }
});

router.post('/chat/doctor/:sessionId/image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
    
    const { message } = req.body;
    const session = await ChatSession.findOne({
      where: { id: req.params.sessionId, userId: req.user.id }
    });
    if (!session) return res.status(404).json({ error: 'Conversation not found' });
    
    const imageUrl = `/uploads/chat-images/${req.file.filename}`;
    const chatMessage = await ChatMessage.create({
      sessionId: session.id,
      sender: 'user',
      message: message || '',
      imageUrl: imageUrl
    });
    
    res.json({ success: true, message: chatMessage });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/appointments', async (req, res) => {
  try {
    console.log('Loading appointments for user:', req.user.id)
    const Appointment = require('../models/Appointment');
    const appointments = await Appointment.findAll({
      where: { 
        [require('sequelize').Op.or]: [
          { userId: req.user.id },
          { patientId: req.user.id }
        ]
      },
      include: [{ model: User, as: 'doctor', attributes: ['id', 'name', 'specialty'] }],
      order: [['date', 'DESC']]
    });
    console.log('Appointments found:', appointments.length)
    res.json(appointments);
  } catch (error) {
    console.error('Appointments error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;