const { Op } = require('sequelize');
const DailyHealthRecord = require('../models/DailyHealthRecord');
const { generateRecommendations } = require('../services/recommendationService');
const alertService = require('../services/alertService');

function calculateBMI(weight, height) {
  if (!weight || !height || height <= 0) return null;
  const heightM = height / 100;
  return Math.round((weight / (heightM * heightM)) * 10) / 10;
}

function analyzeVitals(data) {
  const alerts = [];
  let riskLevel = 'low';
  let summary = '';

  // Blood pressure analysis - use systolic/diastolic directly
  const sys = data.systolic || data.bloodPressureSystolic || 0;
  const dia = data.diastolic || data.bloodPressureDiastolic || 0;
  
  if (sys >= 140 || dia >= 90) {
    alerts.push('Blood pressure is elevated (hypertension risk) - consult doctor');
    riskLevel = 'high';
  } else if (sys >= 130 || dia >= 85) {
    alerts.push('Blood pressure is elevated - monitor regularly');
    riskLevel = 'moderate';
  } else if (sys < 90 || dia < 60) {
    alerts.push('Blood pressure is low - stay hydrated');
    riskLevel = 'moderate';
  }

  // Glucose analysis
  const glucoseVal = data.glucose || data.blood_sugar || 0;
  if (glucoseVal > 0) {
    if (glucoseVal >= 200) {
      alerts.push('High blood glucose (hyperglycemia) - seek immediate medical attention');
      riskLevel = 'critical';
    } else if (glucoseVal > 126) {
      alerts.push('Elevated blood glucose - diabetes risk');
      riskLevel = riskLevel === 'low' ? 'high' : riskLevel;
    } else if (glucoseVal < 70) {
      alerts.push('Low blood glucose (hypoglycemia) - eat something');
      riskLevel = riskLevel === 'low' ? 'high' : riskLevel;
    }
  }

  // BMI analysis
  if (data.bmi && data.bmi > 30) {
    alerts.push('BMI indicates obesity - consider weight management');
    riskLevel = riskLevel === 'low' ? 'moderate' : riskLevel;
  } else if (data.bmi && data.bmi < 18.5) {
    alerts.push('BMI indicates underweight - ensure proper nutrition');
    riskLevel = riskLevel === 'low' ? 'moderate' : riskLevel;
  }

  if (alerts.length === 0) {
    summary = 'All vitals within normal ranges. Excellent health metrics!';
  } else if (alerts.length === 1) {
    summary = alerts[0];
  } else {
    summary = `${alerts.length} health concerns detected. Prioritize the ${riskLevel} risk items.`;
  }

  return { summary, alerts, riskLevel };
}

const testHealthSave = async (req, res) => {
  try {
    console.log('=== TEST SAVE START ===');
    console.log('req.user:', req.user ? { id: req.user.id } : 'NO USER');
    console.log('Full body:', JSON.stringify(req.body));
    
    // Use fixed test user or first user for testing
    const testUserId = req.body.testUserId || req.user?.id;
    if (!testUserId) {
      return res.status(400).json({ error: 'testUserId or authenticated user required' });
    }

    const record = await DailyHealthRecord.create({
      userId: testUserId,
      date: req.body.date || new Date().toISOString().split('T')[0],
      systolic: req.body.systolic || 120,
      diastolic: req.body.diastolic || 80,
      blood_sugar: req.body.blood_sugar || 95,
      heart_rate: req.body.heart_rate || 72,
      notes: req.body.notes || 'Test record from /health/test',
      type: 'bp'
    });

    res.json({ success: true, recordId: record.id, message: 'Test record saved successfully' });
  } catch (error) {
    console.error('Test save error:', error);
    res.status(500).json({ error: error.message, details: error.stack });
  }
};

const addHealthData = async (req, res) => {
  try {
    console.log('========== addHealthData START ==========');
    console.log('req.user:', req.user ? { id: req.user.id } : 'NO USER');
    console.log('Full body:', JSON.stringify(req.body));
    const body = req.body;
    console.log('bloodSugar from body:', body.bloodSugar);
    const date = body.date || new Date().toISOString().split('T')[0];
    const weight = body.weight || body.vitals?.weight || null;
    const height = body.height || body.vitals?.height || null;
    const bmi = calculateBMI(weight, height);
    
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const record = await DailyHealthRecord.create({
      userId: req.user.id,
      date,
      weight,
      height,
      bmi,
      systolic: body.systolic || body.vitals?.systolic || body.bloodPressureSystolic || null,
      diastolic: body.diastolic || body.vitals?.diastolic || body.bloodPressureDiastolic || null,
      blood_sugar: body.bloodSugar || body.glucose || body.bloodWork?.glucose || body.blood_sugar || null,
      glucoseType: body.glucoseType || null,
      heart_rate: body.heart_rate || body.heartRate || null,
      temperature: body.temperature || null,
      oxygen: body.oxygen || null,
      steps: body.steps || null,
      sleep_hours: body.sleep_hours || body.sleepHours || null,
      water_intake: body.water_intake || body.waterIntake || null,
      mood: body.mood || null,
      stress_level: body.stress_level || body.stressLevel || null,
      notes: body.notes || null,
      type: (body.systolic || body.diastolic) ? 'bp' : (body.weight ? 'weight' : (body.bloodSugar || body.glucose ? 'glucose' : 'general'))
    });

    const analysis = analyzeVitals({
      systolic: record.systolic,
      diastolic: record.diastolic,
      glucose: record.blood_sugar,
      bmi: record.bmi
    });

    if (record.systolic && record.diastolic) {
      alertService.checkAndCreateBPAlert(req.user.id, record.systolic, record.diastolic);
    }
    if (record.blood_sugar) {
      try {
        alertService.checkAndCreateGlucoseAlert(req.user.id, record.blood_sugar, record.glucoseType || 'fasting');
      } catch (alertError) {
        console.error('Glucose alert creation failed:', alertError.message);
      }
    }

    res.status(201).json({ healthData: record, insight: analysis });
  } catch (error) {
    console.error('Add health data error:', error);
    console.error('Error stack:', error.stack);
    if (error.name === 'SequelizeValidationError') {
      res.status(400).json({ error: 'Validation failed', details: error.errors });
    } else {
      res.status(500).json({ error: `Failed to save health data: ${error.message}`, details: error.stack });
    }
  }
};

const addBatchHealthData = async (req, res) => {
  try {
    console.log('========== addBatchHealthData START ==========');
    console.log('req.user:', req.user ? { id: req.user.id } : 'NO USER');
    console.log('Full body:', JSON.stringify(req.body));
    
    const date = req.body.date || new Date().toISOString().split('T')[0];
    
    const {
      systolic,
      diastolic, 
      bloodPressureSystolic,
      bloodPressureDiastolic,
      bloodSugar,
      weight,
      height,
      glucoseType,
      notes,
      heart_rate,
      heartRate,
      temperature,
      oxygen,
      steps,
      sleepHours,
      waterIntake,
      mood,
      stressLevel
    } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const bmi = calculateBMI(weight, height);

    const healthData = await DailyHealthRecord.create({
      userId: req.user.id,
      date,
      weight: weight || null,
      height: height || null,
      bmi: bmi,
      systolic: systolic || bloodPressureSystolic || null,
      diastolic: diastolic || bloodPressureDiastolic || null,
      blood_sugar: bloodSugar || null,
      glucoseType: glucoseType || null,
      heart_rate: heart_rate || heartRate || null,
      temperature: temperature || null,
      oxygen: oxygen || null,
      steps: steps || null,
      sleep_hours: sleepHours || null,
      water_intake: waterIntake || null,
      mood: mood || null,
      stress_level: stressLevel || null,
      notes: notes || null,
      type: (systolic || bloodPressureSystolic || diastolic || bloodPressureDiastolic) ? 'bp' : (weight ? 'weight' : (bloodSugar || glucose ? 'glucose' : 'general'))
    });

    const analysis = analyzeVitals({ 
      systolic: systolic || null, 
      diastolic: diastolic || null, 
      glucose: bloodSugar || null, 
      bmi 
    });

    if (systolic || bloodPressureSystolic) {
      try { alertService.checkAndCreateBPAlert(req.user.id, systolic || bloodPressureSystolic, diastolic || bloodPressureDiastolic); } catch(e) { console.error('BP alert error:', e.message) }
    }
    if (bloodSugar) {
      try { alertService.checkAndCreateGlucoseAlert(req.user.id, bloodSugar, glucoseType || 'fasting'); } catch(e) { console.error('Glucose alert error:', e.message); }
    }

    res.status(201).json({ 
      healthData, 
      insight: analysis 
    });
  } catch (error) {
    console.error('Batch health data error:', error);
    console.error('Error stack:', error.stack);
    if (error.name === 'SequelizeValidationError') {
      res.status(400).json({ error: 'Validation failed', details: error.errors });
    } else {
      res.status(500).json({ error: `Failed to save health data: ${error.message}`, details: error.stack });
    }
  }
};

const getHealthHistory = async (req, res) => {
  try {
    const { limit = 20, page = 1 } = req.query;
    const offset = (page - 1) * limit;
    const { count, rows } = await DailyHealthRecord.findAndCountAll({
      where: { userId: req.user.id },
      order: [['date', 'DESC']],
      limit: Number(limit),
      offset
    });
    res.json({ data: rows, total: count, page: Number(page), pages: Math.ceil(count / limit) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getLatestHealthData = async (req, res) => {
  try {
    const data = await DailyHealthRecord.findOne({
      where: { userId: req.user.id },
      order: [['date', 'DESC']]
    });
    if (!data) return res.status(404).json({ error: 'No health data found.' });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateHealthData = async (req, res) => {
  try {
    const allowedUpdates = ['weight', 'height', 'systolic', 'diastolic', 'blood_sugar', 'glucose', 'glucoseType', 'notes', 'date', 'heart_rate', 'temperature', 'oxygen', 'steps', 'sleepHours', 'waterIntake', 'mood', 'stressLevel'];
    const updates = {};
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const [updated] = await DailyHealthRecord.update(updates, {
      where: { id: req.params.id, userId: req.user.id }
    });

    if (!updated) return res.status(404).json({ error: 'Record not found.' });
    const data = await DailyHealthRecord.findByPk(req.params.id);
    const bmi = calculateBMI(data.weight, data.height);
    if (bmi) {
      await data.update({ bmi });
      data.bmi = bmi;
    }
    const analysis = analyzeVitals({
      systolic: data.systolic,
      diastolic: data.diastolic,
      glucose: data.glucose || data.blood_sugar,
      bmi: data.bmi
    });
    res.json({ healthData: data, insight: analysis });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteHealthData = async (req, res) => {
  try {
    const data = await DailyHealthRecord.findByPk(req.params.id);
    if (!data) return res.status(404).json({ error: 'Record not found.' });
    if (data.userId !== req.user.id) return res.status(403).json({ error: 'Not authorized to delete this record.' });
    await DailyHealthRecord.destroy({ where: { id: req.params.id } });
    res.json({ message: 'Record deleted.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getPatientData = async (req, res) => {
  try {
    const data = await DailyHealthRecord.findAll({
      where: { userId: req.params.patientId },
      order: [['date', 'DESC']],
      limit: 50
    });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.testHealthSave = testHealthSave;
exports.addHealthData = addHealthData;
exports.addBatchHealthData = addBatchHealthData;
exports.getHealthHistory = getHealthHistory;
exports.getLatestHealthData = getLatestHealthData;
exports.updateHealthData = updateHealthData;
exports.deleteHealthData = deleteHealthData;
exports.getPatientData = getPatientData;

module.exports = {
  testHealthSave,
  addHealthData,
  addBatchHealthData,
  getHealthHistory,
  getLatestHealthData,
  updateHealthData,
  deleteHealthData,
  getPatientData
};
