const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: 'Too many registration attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const doctorRegisterValidation = [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('role').optional(),
  body('medicalLicense').optional(),
  body('specialty').optional()
];

// Specialties list for doctors
const DOCTOR_SPECIALTIES = [
  'General Practitioner',
  'Cardiology',
  'Dermatology',
  'Endocrinology',
  'Gastroenterology',
  'Neurology',
  'Oncology',
  'Orthopedics',
  'Pediatrics',
  'Psychiatry',
  'Pulmonology',
  'Rheumatology',
  'Urology',
  'Ophthalmology',
  'ENT (Ear, Nose, Throat)',
  'Gynecology',
  'Emergency Medicine',
  'Anesthesiology',
  'Radiology',
  'Pathology'
];

router.get('/specialties', (req, res) => {
  res.json({ specialties: DOCTOR_SPECIALTIES });
});

router.post('/register', registerLimiter, doctorRegisterValidation, authController.register);
router.post('/login', authController.login);
router.get('/me', protect, authController.getMe);
router.patch('/me', protect, authController.updateProfile);
router.post('/change-password', protect, authController.changePassword);
module.exports = router;
