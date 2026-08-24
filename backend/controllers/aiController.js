const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const AIReport = require('../models/AIReport');
const { analyzeSymptoms, analyzeVitals } = require('../services/smartAssistantService');
const { analyzeMedicalImage } = require('../services/imageAnalysisService');
const { generateRecommendations, triageSymptoms } = require('../services/recommendationService');
const User = require('../models/User');
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/medical-images';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => { cb(null, `${req.user.id}-${Date.now()}${path.extname(file.originalname)}`); }
});
const fileFilter = (req, file, cb) => { ['image/jpeg', 'image/png', 'image/jpg'].includes(file.mimetype) ? cb(null, true) : cb(new Error('Only JPEG/PNG images allowed'), false); };
exports.upload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } });
exports.analyzeSymptoms = async (req, res) => {
  try {
    const { symptoms, context } = req.body;
    if (!symptoms || !Array.isArray(symptoms) || symptoms.length === 0) { return res.status(400).json({ error: 'Please provide symptoms as an array.' }); }
    const triage = triageSymptoms(symptoms);
    const result = await analyzeSymptoms(req.user.id, symptoms, context || {});
    res.json({ triage, analysis: result });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.analyzeImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded.' });
    const result = await analyzeMedicalImage(req.user.id, req.file.path, req.body.imageType || 'xray');
    res.json({ result });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.analyzeVitals = async (req, res) => {
  try {
    const { vitals } = req.body;
    if (!vitals) return res.status(400).json({ error: 'Vitals data required.' });
    const ruleRecommendations = generateRecommendations({ vitals }, { age: req.user.dateOfBirth ? Math.floor((new Date() - new Date(req.user.dateOfBirth)) / (365.25 * 24 * 60 * 60 * 1000)) : null });
    const aiAnalysis = await analyzeVitals(req.user.id, vitals);
    res.json({ ruleRecommendations, aiAnalysis });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getMyReports = async (req, res) => {
  try { 
    console.log('getMyReports - user:', req.user?.id, req.user?.name, 'email:', req.user?.email)
    const reports = await AIReport.findAll({ where: { userId: req.user.id }, order: [['createdAt', 'DESC']], limit: 50 }); 
    console.log('Found reports:', reports.length)
    res.json({ 
      userId: req.user.id,
      userName: req.user.name,
      reports 
    }); 
  } catch (error) { 
    console.error('getMyReports error:', error)
    res.status(500).json({ error: error.message }); 
  }
};
exports.getReport = async (req, res) => {
  try { const report = await AIReport.findOne({ where: { id: req.params.id, userId: req.user.id } }); if (!report) return res.status(404).json({ error: 'Report not found.' }); res.json(report); } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getPatientReports = async (req, res) => {
  try { const patient = await User.findOne({ where: { id: req.params.patientId, role: 'patient' } }); if (!patient) return res.status(404).json({ error: 'Patient not found.' }); const reports = await AIReport.findAll({ where: { userId: req.params.patientId }, order: [['createdAt', 'DESC']] }); res.json(reports); } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.reviewReport = async (req, res) => {
  try { 
    const report = await AIReport.findByPk(req.params.id); 
    if (!report) return res.status(404).json({ error: 'Report not found.' }); 
    const patient = await User.findOne({ where: { id: report.userId, role: 'patient' } }); 
    if (!patient) return res.status(404).json({ error: 'Patient not found.' }); 
    const [updated] = await AIReport.update({ 
      reviewedByDoctor: true, 
      doctorId: req.user.id, 
      doctorNotes: req.body.notes,
      aiDiagnosis: req.body.aiDiagnosis,
      doctorValidation: req.body.validation
    }, { where: { id: req.params.id } }); 
    if (!updated) return res.status(404).json({ error: 'Report not found.' }); 
    const updatedReport = await AIReport.findByPk(req.params.id); 
    res.json({ message: 'Review saved.', report: updatedReport }); 
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getDoctorDashboard = async (req, res) => {
  try { const totalPatients = await User.count({ where: { role: 'patient' } }); const pendingReviews = await AIReport.count({ where: { reviewedByDoctor: false } }); const criticalCases = await AIReport.count({ where: { riskLevel: 'critical', reviewedByDoctor: false } }); const recentReports = await AIReport.findAll({ where: { reviewedByDoctor: false }, order: [['createdAt', 'DESC']], limit: 10, include: [{ model: User, as: 'patient', attributes: ['name', 'email'] }] }); res.json({ totalPatients, pendingReviews, criticalCases, recentReports }); } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getDoctorSummary = async (req, res) => {
  try {
    const { patientId } = req.body;
    if (!patientId) return res.status(400).json({ error: 'Patient ID required.' });
    const patient = await User.findOne({ where: { id: patientId, role: 'patient' } });
    if (!patient) return res.status(404).json({ error: 'Patient not found.' });
    const DailyHealthRecord = require('../models/DailyHealthRecord');
    const Medication = require('../models/Medication');
    const Prescription = require('../models/Prescription');
    const healthData = await DailyHealthRecord.findAll({ where: { userId: patientId }, order: [['createdAt', 'DESC']], limit: 30 });
    const medications = await Medication.findAll({ where: { userId: patientId, status: 'active' } });
    const prescriptions = await Prescription.findAll({ where: { userId: patientId, status: 'active' }, limit: 10 });
    const reports = await AIReport.findAll({ where: { userId: patientId }, order: [['createdAt', 'DESC']], limit: 5 });
    const bpReadings = healthData.filter(d => d.systolic && d.diastolic).map(d => ({ date: d.createdAt, value: `${d.systolic}/${d.diastolic}` }));
    const hrReadings = healthData.filter(d => d.heart_rate).map(d => ({ date: d.createdAt, value: d.heart_rate }));
    let riskLevel = 'LOW';
    let riskFactors = [];
    if (bpReadings.length > 0) {
      const latestBP = bpReadings[0].value?.split('/');
      if (latestBP && latestBP[0] && latestBP[1]) {
        const systolic = parseInt(latestBP[0]);
        const diastolic = parseInt(latestBP[1]);
        if (systolic > 160 || diastolic > 100) { riskLevel = 'CRITICAL'; riskFactors.push('Severe hypertension detected'); }
        else if (systolic > 140 || diastolic > 90) { riskLevel = 'HIGH'; riskFactors.push('Hypertension detected'); }
        else if (systolic > 130) { riskLevel = 'MEDIUM'; riskFactors.push('Elevated blood pressure'); }
      }
    }
    const criticalReports = reports.filter(r => r.riskLevel === 'critical');
    if (criticalReports.length > 0) { riskLevel = riskLevel === 'CRITICAL' ? 'CRITICAL' : 'HIGH'; riskFactors.push(`${criticalReports.length} critical AI report(s) pending review`); }
    if (medications.length > 5) riskFactors.push('Multiple active medications - review interactions');
    const suggestedActions = [];
    if (riskLevel === 'CRITICAL' || riskLevel === 'HIGH') { suggestedActions.push('Order blood tests', 'Review current medications', 'Schedule immediate follow-up'); }
    else if (riskLevel === 'MEDIUM') { suggestedActions.push('Monitor blood pressure closely', 'Consider lifestyle modifications'); }
    else { suggestedActions.push('Continue regular monitoring'); }
    const summary = `Patient ${patient.name} shows ${healthData.length} health records over the past 30 days. Latest blood pressure: ${bpReadings[0]?.value || 'N/A'}, heart rate: ${hrReadings[0]?.value || 'N/A'}. Currently on ${medications.length} active medication(s) and ${prescriptions.length} active prescription(s).`;
    res.json({ patient: { id: patient.id, name: patient.name, email: patient.email }, summary, riskLevel, riskFactors, suggestedActions, healthData: { bpReadings, hrReadings }, medications: medications.map(m => ({ name: m.name, dosage: m.dosage, frequency: m.frequency })), recentReports: reports.map(r => ({ type: r.inputType, riskLevel: r.riskLevel, date: r.createdAt })) });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
