const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/appointmentController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

console.log('[ROUTES] Appointment routes file loaded');

// Doctor creates appointment for patient - MUST be first (before /:id)
router.post('/doctor', ctrl.createDoctorAppointment);
console.log('[ROUTES] Registered: POST /doctor');

// Doctor gets their appointments
router.get('/doctor/appointments', ctrl.getDoctorAppointments);
router.get('/doctor/appointments/upcoming', ctrl.getDoctorAppointments);
console.log('[ROUTES] Registered: GET /doctor/appointments');

// Doctor reschedules (MUST be before /:id)
router.patch('/:id/confirm', ctrl.confirmAppointment);
router.patch('/:id/complete', ctrl.completeAppointment);
router.patch('/:id/cancel', ctrl.cancelAppointment);
router.patch('/:id/reschedule', ctrl.rescheduleAppointment);
router.patch('/:id/cancel-by-patient', ctrl.cancelAppointment);
console.log('[ROUTES] Registered: PATCH /:id/*');

// Patient appointment routes
router.get('/', ctrl.getAppointments);
router.get('/upcoming', ctrl.getUpcomingAppointments);

// Doctor list for booking
router.get('/doctors', async (req, res) => {
  try {
    const User = require('../models/User');
    const doctors = await User.findAll({
      where: { role: 'doctor' },
      attributes: ['id', 'name', 'email', 'specialty', 'profilePicture', 'clinicName', 'isVerified']
    });
    res.json(doctors);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/appointments/doctors', async (req, res) => {
  try {
    const User = require('../models/User');
    const doctors = await User.findAll({
      where: { role: 'doctor' },
      attributes: ['id', 'name', 'email', 'specialty', 'profilePicture', 'clinicName', 'isVerified']
    });
    res.json(doctors);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/doctors/:doctorId', async (req, res) => {
  try {
    const User = require('../models/User');
    const doctor = await User.findOne({
      where: { id: req.params.doctorId, role: 'doctor' },
      attributes: ['id', 'name', 'email', 'specialty', 'profilePicture', 'clinicName', 'bio', 'experienceYears']
    });
    if (!doctor) return res.status(404).json({ error: 'Doctor not found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Single appointment by ID (must be after /doctors routes)
router.get('/:id', async (req, res) => {
  try {
    const Appointment = require('../models/Appointment');
    const User = require('../models/User');
    const appointment = await Appointment.findOne({
      where: { id: req.params.id },
      include: [
        { model: User, as: 'patient', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'doctor', attributes: ['id', 'name', 'specialty'] }
      ]
    });
    if (!appointment) return res.status(404).json({ error: 'Appointment not found' });
    res.json(appointment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', ctrl.createAppointment);

// Doctor availability routes
router.get('/doctor/availability/:doctorId', async (req, res) => {
  res.json([]);
});

router.post('/doctor/availability', async (req, res) => {
  res.json({ message: 'Availability set' });
});

module.exports = router;
