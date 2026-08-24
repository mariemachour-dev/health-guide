const { Op } = require('sequelize');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const { sequelize } = require('../config/db');

// Get patient's upcoming appointments
const getUpcomingAppointments = async (req, res) => {
  try {
    const upcoming = await Appointment.findAll({
      where: {
        userId: req.user.id,
        status: { [Op.in]: ['upcoming', 'confirmed'] },
        date: { [Op.gte]: new Date() }
      },
      order: [['date', 'ASC'], ['time', 'ASC']],
      include: [{
        model: User,
        as: 'doctor',
        attributes: ['name', 'specialty', 'profilePicture']
      }]
    });
    res.json(upcoming);
  } catch (error) {
    console.error('Get upcoming appts error:', error);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
};

// Get doctor's appointments
const getDoctorAppointments = async (req, res) => {
  try {
    const { Op } = require('sequelize');
    const appointments = await Appointment.findAll({
      where: {
        [Op.or]: [
          { doctorId: req.user.id },
          { doctorName: req.user.name }
        ]
      },
      order: [['date', 'ASC'], ['time', 'ASC']],
      include: [{
        model: User,
        as: 'patient',
        attributes: ['id', 'name', 'email', 'phone']
      }]
    });
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Create appointment (patient books)
const createAppointment = async (req, res) => {
  try {
    const { doctorId, doctorName, specialty, date, time, endTime, location, notes, reason } = req.body;
    
    if (!date || !time) {
      return res.status(400).json({ error: 'Date and time required' });
    }

    const appointment = await Appointment.create({
      userId: req.user.id,
      patientId: req.user.id,
      patientName: req.user.name,
      patientEmail: req.user.email,
      doctorId: doctorId || null,
      doctorName: doctorName || 'General Appointment',
      specialty: specialty || 'General Practice',
      date,
      time,
      endTime,
      location: location || 'Clinic',
      notes,
      reason,
      status: 'upcoming'
    });

    // Emit real-time notification to doctor if online
    const io = req.app.get('io');
    const connectedUsers = req.app.get('connectedUsers');
    if (doctorId) {
      const doctorSocket = connectedUsers.get(doctorId);
      if (io && doctorSocket) {
        io.to(doctorSocket).emit('new-appointment', { appointment });
      }
    }

    res.status(201).json({ message: 'Appointment scheduled', appointment });
  } catch (error) {
    console.error('Create appointment error:', error);
    res.status(500).json({ error: 'Failed to create appointment' });
  }
};

// Doctor confirms appointment
const confirmAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) return res.status(404).json({ error: 'Appointment not found' });
    if (appointment.doctorId !== req.user.id) return res.status(403).json({ error: 'Not authorized' });

    appointment.status = 'confirmed';
    appointment.confirmedAt = new Date();
    await appointment.save();

    // Notify patient
    const io = req.app.get('io');
    const connectedUsers = req.app.get('connectedUsers');
    const patientSocket = connectedUsers.get(appointment.userId);
    if (io && patientSocket) {
      io.to(patientSocket).emit('appointment-confirmed', { appointment });
    }

    res.json({ message: 'Appointment confirmed', appointment });
  } catch (error) {
    console.error('Confirm appointment error:', error);
    res.status(500).json({ error: 'Failed to confirm appointment' });
  }
};

// Doctor marks complete
const completeAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) return res.status(404).json({ error: 'Appointment not found' });
    
    const isDoctor = appointment.doctorId === req.user.id;
    const isPatient = appointment.userId === req.user.id || appointment.patientId === req.user.id;
    
    if (!isDoctor && !isPatient) return res.status(403).json({ error: 'Not authorized' });
    if (appointment.status !== 'confirmed' && appointment.status !== 'upcoming') {
      return res.status(400).json({ error: 'Can only complete confirmed/upcoming appointments' });
    }

    appointment.status = 'completed';
    await appointment.save();

    // Only increment doctor's completed patients count if doctor completes it
    if (isDoctor) {
      await User.increment('completedPatients', { where: { id: req.user.id } });
    }

    // Notify the other party
    const io = req.app.get('io');
    const connectedUsers = req.app.get('connectedUsers');
    const notifyId = isDoctor ? appointment.userId : appointment.doctorId;
    const socket = connectedUsers.get(notifyId);
    if (io && socket) {
      io.to(socket).emit('appointment-completed', { appointment });
    }

    res.json({ message: 'Appointment completed', appointment });
  } catch (error) {
    console.error('Complete appointment error:', error);
    res.status(500).json({ error: 'Failed to complete appointment' });
  }
};

// Doctor cancels appointment
const cancelAppointment = async (req, res) => {
  try {
    const { cancelReason } = req.body;
    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) return res.status(404).json({ error: 'Appointment not found' });
    
    const isDoctor = appointment.doctorId === req.user.id;
    const isPatient = appointment.userId === req.user.id || appointment.patientId === req.user.id;
    
    if (!isDoctor && !isPatient) return res.status(403).json({ error: 'Not authorized' });

    appointment.status = 'cancelled';
    appointment.cancelledAt = new Date();
    appointment.cancelledBy = req.user.id;
    appointment.cancelReason = cancelReason || (isDoctor ? 'Cancelled by doctor' : 'Cancelled by patient');
    await appointment.save();

    // Notify the other party
    const io = req.app.get('io');
    const connectedUsers = req.app.get('connectedUsers');
    const notifyId = isDoctor ? appointment.userId : appointment.doctorId;
    const socket = connectedUsers.get(notifyId);
    if (io && socket) {
      io.to(socket).emit('appointment-cancelled', { appointment });
    }

    res.json({ message: 'Appointment cancelled', appointment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Doctor reschedules
const rescheduleAppointment = async (req, res) => {
  try {
    const { date, time, endTime, reason } = req.body;
    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) return res.status(404).json({ error: 'Appointment not found' });
    if (appointment.doctorId !== req.user.id) return res.status(403).json({ error: 'Not authorized' });

    appointment.date = date;
    appointment.time = time;
    appointment.endTime = endTime;
    appointment.notes += `\n[Rescheduled: ${new Date().toISOString()}] Reason: ${reason || 'No reason provided'}`;
    await appointment.save();

    res.json({ message: 'Appointment rescheduled', appointment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Doctor creates appointment for patient
const createDoctorAppointment = async (req, res) => {
  try {
    const { patientId, patientName, patientEmail, date, time, endTime, location, reason, specialty } = req.body;
    
    if (!date || !time || !patientId) {
      return res.status(400).json({ error: 'Date, time, and patientId required' });
    }

    const patient = await User.findByPk(patientId);
    if (!patient || patient.role !== 'patient') {
      return res.status(404).json({ error: 'Patient not found' });
    }

    const appointment = await Appointment.create({
      userId: patientId,
      patientId: patientId,
      patientName: patient.name,
      patientEmail: patient.email,
      doctorId: req.user.id,
      doctorName: req.user.name,
      specialty: specialty || req.user.specialty || 'General Practice',
      date,
      time,
      endTime,
      location: location || 'Clinic',
      reason,
      status: 'upcoming'
    });

    const io = req.app.get('io');
    const connectedUsers = req.app.get('connectedUsers');
    const patientSocket = connectedUsers.get(patientId);
    if (io && patientSocket) {
      io.to(patientSocket).emit('new-appointment', { appointment });
    }

    res.status(201).json({ message: 'Appointment scheduled', appointment });
  } catch (error) {
    console.error('Create doctor appointment error:', error);
    res.status(500).json({ error: 'Failed to create appointment' });
  }
};

// Get all appointments for patient
const getAppointments = async (req, res) => {
  try {
    const { status, limit = 20 } = req.query;
    const where = { userId: req.user.id };
    if (status) where.status = status;

    const appointments = await Appointment.findAll({
      where,
      order: [['date', 'DESC'], ['createdAt', 'DESC']],
      limit: parseInt(limit),
      include: [{
        model: User,
        as: 'doctor',
        attributes: ['name', 'specialty']
      }]
    });
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getUpcomingAppointments = getUpcomingAppointments;
exports.getDoctorAppointments = getDoctorAppointments;
exports.createAppointment = createAppointment;
exports.createDoctorAppointment = createDoctorAppointment;
exports.confirmAppointment = confirmAppointment;
exports.completeAppointment = completeAppointment;
exports.cancelAppointment = cancelAppointment;
exports.rescheduleAppointment = rescheduleAppointment;
exports.getAppointments = getAppointments;

module.exports = {
  getUpcomingAppointments,
  getDoctorAppointments,
  createAppointment,
  createDoctorAppointment,
  confirmAppointment,
  completeAppointment,
  cancelAppointment,
  rescheduleAppointment,
  getAppointments
};

