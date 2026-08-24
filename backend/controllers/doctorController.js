const { Op } = require('sequelize');
const User = require('../models/User');
const DailyHealthRecord = require('../models/DailyHealthRecord');
const Medication = require('../models/Medication');
const Appointment = require('../models/Appointment');
const AIReport = require('../models/AIReport');
const Prescription = require('../models/Prescription');
const ChatSession = require('../models/ChatSession');
const ChatMessage = require('../models/ChatMessage');
const { sequelize } = require('../config/db');
const alertService = require('../services/alertService');
const healthMonitoringService = require('../services/healthMonitoringService');

// Get doctor profile with specialty, patients, and statistics
exports.getDoctorProfile = async (req, res) => {
  try {
    const doctor = await User.findOne({ 
      where: { id: req.user.id, role: 'doctor' },
      attributes: ['id', 'name', 'email', 'medicalLicense', 'specialty', 'isVerified', 'profilePicture', 'createdAt', 'completedPatients', 'clinicName', 'bio', 'experienceYears', 'consultationDuration', 'messagingEnabled', 'videoConsultationEnabled', 'availability']
    });
    
    if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' });
    
    // Get total patients count - count only completed appointments for this doctor
    const totalPatients = await Appointment.count({
      where: { 
        doctorId: req.user.id,
        status: 'completed'
      }
    });
    
    // Get recent patients with details (last 10)
    const recentPatients = await User.findAll({
      where: { role: 'patient' },
      attributes: ['id', 'name', 'email', 'dateOfBirth', 'gender', 'createdAt'],
      order: [['createdAt', 'DESC']],
      limit: 10
    });
    
    // Get comprehensive patient statistics
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const newThisMonth = await User.count({
      where: { 
        role: 'patient',
        createdAt: { [Op.gte]: thirtyDaysAgo }
      }
    });
    
    const withAppointments = await Appointment.count({
      where: { doctorId: req.user.id },
      distinct: true,
      col: 'userId'
    });
    
    const withPrescriptions = await Prescription.count({
      where: { doctorId: req.user.id },
      distinct: true,
      col: 'patientId'
    });
    
    const patientStats = {
      totalPatients,
      newThisMonth,
      withAppointments,
      withPrescriptions
    };
    
    res.json({ doctor, recentPatients, patientStats });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Update doctor profile
exports.updateDoctorProfile = async (req, res) => {
  try {
    const allowedUpdates = ['name', 'email', 'phone', 'specialty', 'medicalLicense', 'clinicName', 'bio', 'experienceYears', 'consultationDuration', 'messagingEnabled', 'videoConsultationEnabled', 'availability', 'profilePicture'];
    const updates = {};
    
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Log the profilePicture length if present
    if (updates.profilePicture) {
      console.log('[UPDATE] profilePicture length:', updates.profilePicture.length)
      console.log('[UPDATE] profilePicture first 50 chars:', updates.profilePicture.substring(0, 50))
    }
    
    const doctor = await User.findOne({ 
      where: { id: req.user.id, role: 'doctor' }
    });
    
    if (!doctor) return res.status(404).json({ error: 'Doctor profile not found' });
    
    try {
      // Use raw query for profilePicture since it might have size issues
      if (updates.profilePicture) {
        await sequelize.query(
          'UPDATE users SET profilePicture = :pic, updatedAt = NOW() WHERE id = :id',
          {
            replacements: { pic: updates.profilePicture, id: doctor.id },
            type: sequelize.QueryTypes.UPDATE
          }
        );
        // Reload the doctor to get updated values
        await doctor.reload();
      }
      // Update other fields
      const otherUpdates = { ...updates };
      delete otherUpdates.profilePicture;
      if (Object.keys(otherUpdates).length > 0) {
        await doctor.update(otherUpdates);
      }
    } catch (updateError) {
      console.error('[UPDATE] Error during update:', updateError.message)
      return res.status(500).json({ error: 'Database update failed: ' + updateError.message });
    }
    
    res.json({ 
      message: 'Profile updated successfully', 
      doctor: {
        id: doctor.id,
        name: doctor.name,
        email: doctor.email,
        phone: doctor.phone,
        specialty: doctor.specialty,
        medicalLicense: doctor.medicalLicense,
        clinicName: doctor.clinicName,
        bio: doctor.bio,
        experienceYears: doctor.experienceYears,
        consultationDuration: doctor.consultationDuration,
        messagingEnabled: doctor.messagingEnabled,
        videoConsultationEnabled: doctor.videoConsultationEnabled,
        availability: doctor.availability,
        profilePicture: doctor.profilePicture
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPatients = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const patientIds = await Appointment.findAll({
      where: { doctorId },
      attributes: ['userId'],
      group: ['userId']
    });
    const ids = patientIds.map(p => p.userId);
    if (ids.length === 0) {
      return res.json([]);
    }
    const { Op } = require('sequelize');
    const patients = await User.findAll({ 
      where: { id: { [Op.in]: ids }, role: 'patient' }, 
      attributes: ['id', 'name', 'email', 'dateOfBirth', 'gender', 'createdAt'], 
      order: [['createdAt', 'DESC']] 
    });
    res.json(patients);
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getPatientDetails = async (req, res) => {
  try {
    const patient = await User.findOne({ where: { id: req.params.patientId, role: 'patient' }, attributes: ['id', 'name', 'email', 'dateOfBirth', 'gender', 'createdAt'] });
    if (!patient) return res.status(404).json({ error: 'Patient not found' });
    const healthData = await DailyHealthRecord.findAll({ where: { userId: req.params.patientId }, attributes: ['id', 'date', 'systolic', 'diastolic', 'heart_rate', 'oxygen', 'temperature', 'weight', 'height', 'blood_sugar', 'notes', 'createdAt'], order: [['createdAt', 'DESC']], limit: 50 });
    const medications = await Medication.findAll({ where: { userId: req.params.patientId }, attributes: ['id', 'name', 'dosage', 'frequency', 'active', 'createdAt'], order: [['createdAt', 'DESC']] });
    const appointments = await Appointment.findAll({ where: { userId: req.params.patientId }, order: [['date', 'DESC']] });
    const reports = await AIReport.findAll({ where: { userId: req.params.patientId }, order: [['createdAt', 'DESC']], limit: 20 });
    const prescriptions = await Prescription.findAll({ where: { patientId: req.params.patientId }, order: [['createdAt', 'DESC']] });
    res.json({ patient, healthData, medications, appointments, reports, prescriptions });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

exports.getPatientHealthRecords = async (req, res) => {
  try {
    const healthData = await DailyHealthRecord.findAll({ 
      where: { userId: req.params.patientId }, 
      attributes: ['id', 'date', 'systolic', 'diastolic', 'heart_rate', 'oxygen', 'temperature', 'weight', 'blood_sugar', 'createdAt'],
      order: [['createdAt', 'DESC']],
      limit: 100
    });
    res.json(healthData);
  } catch (error) { res.status(500).json({ error: error.message }); }
};

exports.getPatientsRecentActivity = async (req, res) => {
  try {
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    const recentHealthData = await DailyHealthRecord.findAll({
      where: { createdAt: { [Op.gte]: oneDayAgo } },
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'DESC']],
      limit: 20
    });
    const recentReports = await AIReport.findAll({
      where: { createdAt: { [Op.gte]: oneDayAgo } },
      include: [{ model: User, as: 'patient', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'DESC']],
      limit: 20
    });
    const criticalReports = recentReports.filter(r => r.riskLevel === 'critical' || r.riskLevel === 'high');
    res.json({ recentHealthData, recentReports, criticalReports, count: recentHealthData.length + recentReports.length });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.createPrescription = async (req, res) => {
  try { const { patientId, medicationName, dosage, frequency, duration, instructions, startDate, endDate, notes } = req.body; const patient = await User.findOne({ where: { id: patientId, role: 'patient' } }); if (!patient) return res.status(404).json({ error: 'Patient not found' }); const prescription = await Prescription.create({ patientId, doctorId: req.user.id, medicationName, dosage, frequency, duration, instructions, startDate, endDate, notes }); res.status(201).json({ message: 'Prescription created', prescription }); } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.updatePrescription = async (req, res) => {
  try { const prescription = await Prescription.findOne({ where: { id: req.params.id, doctorId: req.user.id } }); if (!prescription) return res.status(404).json({ error: 'Prescription not found' }); const allowedUpdates = ['medicationName', 'dosage', 'frequency', 'duration', 'instructions', 'startDate', 'endDate', 'notes']; const updates = {}; allowedUpdates.forEach(field => { if (req.body[field] !== undefined) updates[field] = req.body[field] }); await prescription.update(updates); res.json({ message: 'Prescription updated', prescription }); } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.cancelPrescription = async (req, res) => {
  try { const prescription = await Prescription.findOne({ where: { id: req.params.id, doctorId: req.user.id } }); if (!prescription) return res.status(404).json({ error: 'Prescription not found' }); await prescription.update({ status: 'cancelled', isActive: false }); res.json({ message: 'Prescription cancelled', prescription }); } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getMyPrescriptions = async (req, res) => {
  try { const prescriptions = await Prescription.findAll({ where: { doctorId: req.user.id }, include: [{ model: User, as: 'patient', attributes: ['id', 'name', 'email'] }], order: [['createdAt', 'DESC']] }); res.json(prescriptions); } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getAllAppointments = async (req, res) => {
  try { const appointments = await Appointment.findAll({ where: { doctorId: req.user.id }, include: [{ model: User, as: 'patient', attributes: ['id', 'name', 'email'] }], order: [['date', 'ASC']] }); res.json(appointments); } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getDoctorStats = async (req, res) => {
  try { 
    const { Op } = require('sequelize');
    const whereClause = {
      [Op.or]: [
        { doctorId: req.user.id },
        { doctorName: req.user.name }
      ]
    };
    const totalPatients = await Appointment.count({ where: { ...whereClause, status: 'completed' } }); 
    const totalPrescriptions = await Prescription.count({ where: { doctorId: req.user.id } }); 
    const activePrescriptions = await Prescription.count({ where: { doctorId: req.user.id, status: 'active' } }); 
    const pendingReports = await AIReport.count({ where: { reviewedByDoctor: false } }); 
    const criticalCases = await AIReport.count({ where: { riskLevel: 'critical', reviewedByDoctor: false } }); 
    const today = new Date(); today.setHours(0, 0, 0, 0); const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1); 
    const todayAppointments = await Appointment.count({ where: { ...whereClause, date: { [Op.gte]: today, [Op.lt]: tomorrow } } }); 
    const completedPatients = await Appointment.count({ where: { ...whereClause, status: 'completed' } });
    res.json({ totalPatients, totalPrescriptions, activePrescriptions, pendingReports, criticalCases, todayAppointments }); 
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.searchPatients = async (req, res) => {
  try {
    const { Op } = require('sequelize');
    const { q } = req.query;
    const whereClause = {
      [Op.or]: [
        { doctorId: req.user.id },
        { doctorName: req.user.name }
      ]
    };
    const patientIds = await Appointment.findAll({
      where: whereClause,
      attributes: ['userId'],
      group: ['userId']
    });
    const ids = patientIds.map(p => p.userId);
    if (ids.length === 0) {
      return res.json([]);
    }
    const patients = await User.findAll({ 
      where: { id: { [Op.in]: ids }, role: 'patient', [Op.or]: [{ name: { [Op.like]: `%${q}%` } }, { email: { [Op.like]: `%${q}%` } }] }, 
      attributes: ['id', 'name', 'email', 'dateOfBirth', 'gender'], 
      limit: 20 
    });
    res.json(patients);
  } catch (error) { res.status(500).json({ error: error.message }); }
};

exports.getPatientRiskLevels = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const patientIds = await Appointment.findAll({
      where: { doctorId },
      attributes: ['userId'],
      group: ['userId']
    });
    const ids = patientIds.map(p => p.userId);
    if (ids.length === 0) {
      return res.json([]);
    }
    const patients = await User.findAll({ 
      where: { id: { [Op.in]: ids }, role: 'patient' },
      attributes: ['id', 'name', 'email'],
      order: [['name', 'ASC']]
    });
    const HealthProfile = require('../models/HealthProfile');
    const aiReports = require('../models/AIReport');
    const patientRisks = [];
    for (const patient of patients) {
      const latestData = await DailyHealthRecord.findOne({ where: { userId: patient.id }, order: [['createdAt', 'DESC']] });
      const criticalReports = await aiReports.count({ where: { userId: patient.id, riskLevel: 'critical', reviewedByDoctor: false } });
      const recentBP = latestData?.systolic || latestData?.diastolic;
      let riskLevel = 'LOW';
      if (criticalReports > 0) riskLevel = 'CRITICAL';
      else if (recentBP && recentBP > 140) riskLevel = 'HIGH';
      else if (recentBP && recentBP > 130) riskLevel = 'MEDIUM';
      patientRisks.push({ patient, riskLevel });
    }
    patientRisks.sort((a, b) => {
      const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
      return order[a.riskLevel] - order[b.riskLevel];
    });
    res.json(patientRisks);
  } catch (error) { res.status(500).json({ error: error.message }); }
};

exports.getDoctorAnalytics = async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const whereClause = {
      [Op.or]: [
        { doctorId: req.user.id },
        { doctorName: req.user.name }
      ]
    };
    const totalPatients = await Appointment.count({ where: { ...whereClause, status: 'completed' } });
    const thisMonthPatients = await Appointment.count({ where: { ...whereClause, status: 'completed', createdAt: { [Op.gte]: thirtyDaysAgo } } });
    const appointments = await Appointment.findAll({ where: { ...whereClause, status: 'completed' } });
    const completedCount = appointments.length;
    const totalConsultationTime = appointments.reduce((sum, a) => sum + (a.duration || 30), 0);
    const avgConsultationTime = completedCount > 0 ? Math.round(totalConsultationTime / completedCount) : 0;
    const totalAppointments = await Appointment.count({ where: whereClause });
    const canceledCount = await Appointment.count({ where: { ...whereClause, status: 'cancelled' } });
    console.log('[Analytics] doctorId:', req.user.id, 'doctorName:', req.user.name, 'cancelledCount:', canceledCount);
    const successRate = totalAppointments > 0 ? Math.round((completedCount / totalAppointments) * 100) : 0;
    const patientsPerDay = thisMonthPatients / 30;
    res.json({ totalPatients, thisMonthPatients, avgConsultationTime, successRate, patientsPerDay, completedAppointments: completedCount, totalAppointments, canceledAppointments: canceledCount });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

exports.getNotifications = async (req, res) => {
  try {
    const notifications = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
    const whereClause = {
      [Op.or]: [
        { doctorId: req.user.id },
        { doctorName: req.user.name }
      ]
    };
    const todayAppointments = await Appointment.findAll({ where: { ...whereClause, date: { [Op.gte]: today, [Op.lt]: tomorrow } } });
    if (todayAppointments.length > 0) notifications.push({ type: 'appointment', message: `${todayAppointments.length} appointment(s) today`, count: todayAppointments.length });
    const criticalReports = await AIReport.count({ where: { riskLevel: 'critical', reviewedByDoctor: false } });
    if (criticalReports > 0) notifications.push({ type: 'critical', message: `${criticalReports} critical case(s) need attention`, count: criticalReports });
    const pendingReviews = await AIReport.count({ where: { reviewedByDoctor: false } });
    if (pendingReviews > 0) notifications.push({ type: 'report', message: `${pendingReviews} AI report(s) pending review`, count: pendingReviews });
    res.json(notifications);
  } catch (error) { res.status(500).json({ error: error.message }); }
};

exports.markNotificationRead = async (req, res) => {
  try { res.json({ message: 'Notification marked as read' }); } catch (error) { res.status(500).json({ error: error.message }); }
};

exports.getCriticalAlerts = async (req, res) => {
  try {
    const alerts = await alertService.getCriticalAlerts();
    const alertsWithPatient = await Promise.all(alerts.map(async (alert) => {
      const patient = await User.findByPk(alert.userId, { attributes: ['id', 'name', 'email'] });
      return { ...alert.toJSON(), patient };
    }));
    res.json(alertsWithPatient);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPatientHealthTrends = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { days = 7 } = req.query;
    const patient = await User.findOne({ where: { id: patientId, role: 'patient' } });
    if (!patient) return res.status(404).json({ error: 'Patient not found' });
    const [bpAnalysis, glucoseAnalysis, weightAnalysis] = await Promise.all([
      healthMonitoringService.analyzeBPTrend(patientId, parseInt(days)),
      healthMonitoringService.analyzeGlucoseTrend(patientId, parseInt(days)),
      healthMonitoringService.analyzeWeightTrend(patientId, parseInt(days) * 4)
    ]);
    const healthReport = await healthMonitoringService.getComprehensiveHealthReport(patientId);
    res.json({ patient: { id: patient.id, name: patient.name }, trends: { bloodPressure: bpAnalysis, glucose: glucoseAnalysis, weight: weightAnalysis }, healthReport });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPatientConversations = async (req, res) => {
  try {
    console.log('getPatientConversations - doctor ID:', req.user.id);
    const sessions = await ChatSession.findAll({
      where: { doctorId: req.user.id },
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'DESC']]
    });
    console.log('Found sessions:', sessions.length, sessions.map(s => ({ id: s.id, userId: s.userId, title: s.title })));
    res.json(sessions);
  } catch (error) { 
    console.error('getPatientConversations error:', error);
    console.error('Error name:', error.name);
    console.error('Error parent:', error.parent?.message);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: error.message, details: error.parent?.message, stack: error.stack }); 
  }
};

exports.getPatientConversation = async (req, res) => {
  try {
    const { patientId } = req.params;
    console.log('getPatientConversation - patientId:', patientId, 'doctorId:', req.user.id);
    const sessions = await ChatSession.findAll({
      where: { userId: patientId, doctorId: req.user.id },
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'DESC']]
    });
    console.log('Found sessions:', sessions.length);
    if (sessions.length === 0) return res.json({ session: null, messages: [] });
    const session = sessions[0];
    const messages = await ChatMessage.findAll({
      where: { sessionId: session.id },
      order: [['timestamp', 'ASC']]
    });
    console.log('Found messages:', messages.length);
    res.json({ session, messages });
  } catch (error) { 
    console.error('getPatientConversation error:', error);
    console.error('Error name:', error.name);
    console.error('Error parent:', error.parent?.message);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: error.message, details: error.parent?.message, stack: error.stack }); 
  }
};

exports.replyToPatient = async (req, res) => {
  try {
    const { message } = req.body;
    const sessionId = req.params.sessionId;
    console.log('replyToPatient - sessionId:', sessionId, 'type:', typeof sessionId, 'doctorId:', req.user.id, 'message:', message);
    if (!message) return res.status(400).json({ error: 'Message is required' });
    if (!sessionId) return res.status(400).json({ error: 'Session ID is required' });
    
    console.log('Step 1: Finding session with where:', { id: sessionId, doctorId: req.user.id });
    const session = await ChatSession.findOne({
      where: { id: sessionId, doctorId: req.user.id }
    });
    console.log('Step 2: Found session:', session ? session.id : 'NULL');
    if (!session) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    console.log('Step 3: Creating message for sessionId:', session.id);
    const newMessage = await ChatMessage.create({
      sessionId: session.id,
      sender: 'doctor',
      message: message
    });
    console.log('Step 4: Created message:', newMessage.id);
    const messages = await ChatMessage.findAll({
      where: { sessionId: session.id },
      order: [['timestamp', 'DESC']],
      limit: 1
    });
    console.log('Step 5: Fetched messages count:', messages.length);
    res.json({ success: true, message: messages[0] });
  } catch (error) { 
    console.error('replyToPatient error:', error);
    console.error('Error name:', error.name);
    console.error('Error parent:', error.parent?.message);
    console.error('Stack:', error.stack);
    res.status(500).json({ error: error.message, details: error.parent?.message, stack: error.stack }); 
  }
};
