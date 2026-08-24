const express = require('express');
const router = express.Router();
const doctorController = require('../controllers/doctorController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const User = require('../models/User');
const multer = require('multer');
const path = require('path');

console.log('[ROUTES] Doctor routes file loaded');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/profile-pictures');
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

// Cleanup route - no auth required (placed before the protected routes)
router.delete('/cleanup/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const doctors = await User.findAll({ where: { name, role: 'doctor' } });
    
    if (doctors.length === 0) {
      return res.json({ message: 'No doctors found with this name' });
    }
    
    const doctorIds = doctors.map(d => d.id);
    
    // Delete related records first
    const AIReport = require('../models/AIReport');
    // Clear doctor references
    await AIReport.update({ doctorId: null }, { where: { doctorId: doctorIds } });
    
    // Delete appointments where this doctor is the doctor
    const Appointment = require('../models/Appointment');
    await Appointment.destroy({ where: { doctorId: doctorIds } });
    
    // Delete prescriptions where this doctor is the doctor
    const Prescription = require('../models/Prescription');
    await Prescription.destroy({ where: { doctorId: doctorIds } });
    
    // Delete health data for these doctors (if they have patient records too)
    const DailyHealthRecord = require('../models/DailyHealthRecord');
    await DailyHealthRecord.destroy({ where: { userId: doctorIds } });
    
    // Delete medications for these doctors
    const Medication = require('../models/Medication');
    await Medication.destroy({ where: { userId: doctorIds } });
    
    // Delete chat sessions for these doctors
    const ChatSession = require('../models/ChatSession');
    await ChatSession.destroy({ where: { userId: doctorIds } });
    
    // Delete health profiles for these doctors
    const HealthProfile = require('../models/HealthProfile');
    await HealthProfile.destroy({ where: { userId: doctorIds } });
    
    // Delete AI reports where these doctors are users (if they also have patient records)
    await AIReport.destroy({ where: { userId: doctorIds } });
    
    // Now delete the doctors
    const deleted = await User.destroy({
      where: { id: doctorIds, role: 'doctor' }
    });
    res.json({ message: `Deleted ${deleted} doctor(s) named "${name}"` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Public route: Search doctors by specialty (no auth required for patients)
router.get('/search', async (req, res) => {
  try {
    const { specialty, limit = 20 } = req.query;
    
    if (!specialty) {
      return res.status(400).json({ error: 'Specialty is required for search' });
    }
    
    const doctors = await User.findAll({
      where: {
        role: 'doctor',
        specialty: { [require('sequelize').Op.iLike]: `%${specialty}%` },
        isVerified: true
      },
      attributes: ['id', 'name', 'email', 'specialty', 'profilePicture', 'createdAt'],
      limit: parseInt(limit)
    });
    
    res.json({ doctors });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Public route: Get all available doctors with specialties
router.get('/specialties', async (req, res) => {
  try {
    const doctors = await User.findAll({
      where: { 
        role: 'doctor',
        specialty: { [require('sequelize').Op.ne]: null }
      },
      attributes: ['id', 'name', 'specialty', 'profilePicture'],
      order: [['name', 'ASC']]
    });
    
    res.json({ doctors });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// All routes below require authentication
router.use(protect);
router.use(restrictTo('doctor', 'admin'));

console.log('[ROUTES] Doctor routes: auth middleware applied - ALL routes after this require doctor/admin');

// These routes must be BEFORE /:patientId to avoid conflicts
router.get('/patients', doctorController.getPatients);
router.get('/patients/search', doctorController.searchPatients);
router.get('/patients/recent-activity', doctorController.getPatientsRecentActivity);
router.get('/stats', doctorController.getDoctorStats);
router.get('/risk-levels', doctorController.getPatientRiskLevels);
router.get('/analytics', doctorController.getDoctorAnalytics);
router.get('/notifications', doctorController.getNotifications);
router.get('/alerts/critical', doctorController.getCriticalAlerts);
console.log('[ROUTES] Registered: GET /patients, /stats, /risk-levels, /analytics, /notifications, /alerts/critical');

router.get('/profile', doctorController.getDoctorProfile);
router.put('/profile', doctorController.updateDoctorProfile);
router.put('/profile/picture', upload.single('profilePicture'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image uploaded' });
    }
    const imageUrl = `/uploads/profile-pictures/${req.file.filename}`;
    const User = require('../models/User');
    const { sequelize } = require('../config/db');
    await sequelize.query(
      'UPDATE users SET profilePicture = :pic, updatedAt = NOW() WHERE id = :id',
      {
        replacements: { pic: imageUrl, id: req.user.id },
        type: sequelize.QueryTypes.UPDATE
      }
    );
    res.json({ profilePicture: imageUrl });
  } catch (error) {
    console.error('Profile picture upload error:', error);
    res.status(500).json({ error: 'Failed to upload profile picture' });
  }
});
router.get('/patients', doctorController.getPatients);
router.get('/patients/search', doctorController.searchPatients);
router.get('/patients/:patientId', doctorController.getPatientDetails);
router.get('/patients/:patientId/health-records', doctorController.getPatientHealthRecords);
router.get('/patients/recent-activity', doctorController.getPatientsRecentActivity);
router.get('/appointments', doctorController.getAllAppointments);
router.get('/prescriptions', doctorController.getMyPrescriptions);
router.post('/prescriptions', doctorController.createPrescription);
router.patch('/prescriptions/:id', doctorController.updatePrescription);
router.delete('/prescriptions/:id', doctorController.cancelPrescription);
router.get('/stats', doctorController.getDoctorStats);
router.get('/risk-levels', doctorController.getPatientRiskLevels);
router.get('/analytics', doctorController.getDoctorAnalytics);
router.get('/notifications', doctorController.getNotifications);
router.patch('/notifications/:id/read', doctorController.markNotificationRead);
router.get('/chat/patients', doctorController.getPatientConversations);
router.get('/chat/patient/:patientId', doctorController.getPatientConversation);
router.post('/chat/patient/:sessionId/reply', doctorController.replyToPatient);
router.post('/chat/patient/:sessionId/image', upload.single('image'), async (req, res) => {
  try {
    const ChatSession = require('../models/ChatSession');
    const ChatMessage = require('../models/ChatMessage');
    
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
    
    const { message } = req.body;
    const session = await ChatSession.findOne({
      where: { id: req.params.sessionId, doctorId: req.user.id }
    });
    if (!session) return res.status(404).json({ error: 'Conversation not found' });
    
    const imageUrl = `/uploads/chat-images/${req.file.filename}`;
    const chatMessage = await ChatMessage.create({
      sessionId: session.id,
      sender: 'doctor',
      message: message || '',
      imageUrl: imageUrl
    });
    
    res.json({ success: true, message: chatMessage });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ error: error.message });
  }
});
router.get('/alerts/critical', doctorController.getCriticalAlerts);
router.get('/patients/:patientId/health-trends', doctorController.getPatientHealthTrends);

module.exports = router;
