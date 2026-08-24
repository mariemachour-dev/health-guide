const { Op } = require('sequelize');
const db = require('../config/db');
const DailyHealthRecord = require('../models/DailyHealthRecord');
const AIReport = require('../models/AIReport');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const Medication = require('../models/Medication');

// Calculate BMI
function calculateBMI(weight, height) {
  if (!weight || !height || height <= 0) return null;
  const heightM = height / 100;
  return Math.round((weight / (heightM * heightM)) * 10) / 10;
}

// Analyze vitals for risk
function analyzeVitalsRecord(record) {
  const alerts = [];
  let riskLevel = 'low';

  // Blood Pressure
  const sys = record.systolic;
  const dia = record.diastolic;
  if (sys >= 180 || dia >= 120) {
    alerts.push('Hypertensive crisis - EMERGENCY');
    riskLevel = 'critical';
  } else if (sys >= 140 || dia >= 90) {
    alerts.push('Hypertension detected');
    riskLevel = 'high';
  } else if (sys >= 130 || dia >= 85) {
    alerts.push('Elevated blood pressure');
    riskLevel = 'moderate';
  }

  // Glucose
  const glucose = record.blood_sugar || record.glucose;
  if (glucose > 200) {
    alerts.push('Critical hyperglycemia');
    riskLevel = 'critical';
  } else if (glucose > 126) {
    alerts.push('Hyperglycemia - diabetes risk');
    riskLevel = riskLevel === 'low' ? 'high' : riskLevel;
  } else if (glucose < 70) {
    alerts.push('Hypoglycemia detected');
    riskLevel = riskLevel === 'low' ? 'high' : riskLevel;
  }

  // BMI
  if (record.bmi > 30) {
    alerts.push('Obesity detected');
    riskLevel = riskLevel === 'low' ? 'moderate' : riskLevel;
  } else if (record.bmi < 18.5) {
    alerts.push('Underweight');
    riskLevel = riskLevel === 'low' ? 'moderate' : riskLevel;
  }

  // Heart Rate
  if (record.heart_rate > 100) {
    alerts.push('Tachycardia');
    riskLevel = riskLevel === 'low' ? 'moderate' : riskLevel;
  } else if (record.heart_rate < 50) {
    alerts.push('Bradycardia');
    riskLevel = riskLevel === 'low' ? 'moderate' : riskLevel;
  }

  return { riskLevel, alerts: alerts.slice(0, 3) }; // Max 3 alerts
}

// DASHBOARD OVERVIEW
const getOverview = async (req, res) => {
  try {
    console.log('getOverview - user:', req.user?.id, req.user?.name)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalRecords,
      totalReports,
      activeMeds,
      upcomingAppts,
      latestVitals,
      healthScoreData,
      riskDistribution
    ] = await Promise.all([
      DailyHealthRecord.count({ where: { userId: req.user.id } }),
      AIReport.count({ where: { userId: req.user.id } }),
      Medication.count({ where: { userId: req.user.id, active: true } }),
      Appointment.count({
        where: {
          userId: req.user.id,
          status: { [Op.in]: ['upcoming', 'confirmed'] },
          date: { [Op.gte]: new Date() }
        }
      }),
      DailyHealthRecord.findOne({
        where: { userId: req.user.id },
        order: [['date', 'DESC']]
      }),
      DailyHealthRecord.findAll({
        where: {
          userId: req.user.id,
          date: { [Op.gte]: thirtyDaysAgo }
        },
        order: [['date', 'DESC']],
        limit: 30
      }),
      db.sequelize.query(
        `SELECT riskLevel, COUNT(*) as count FROM ai_reports WHERE userId = :userId GROUP BY riskLevel`,
        { replacements: { userId: req.user.id }, type: db.sequelize.QueryTypes.SELECT }
      )
    ]);

    console.log('getOverview - totalReports:', totalRecords, totalReports, activeMeds, upcomingAppts)
    console.log('getOverview - riskDistribution:', riskDistribution)

    // Simple health score (0-100)
    const recentRecords = healthScoreData.length;
    const score = recentRecords > 0 ? Math.min(95, 70 + (recentRecords * 1)) : 50;
    const hsColor = score > 80 ? '#10B981' : score > 40 ? '#F59E0B' : '#EF4444';

    res.json({
      totalRecords,
      totalReports,
      activeMedications: activeMeds,
      upcomingAppointments: upcomingAppts,
      latestVitals: latestVitals ? {
        systolic: latestVitals.systolic || latestVitals.bloodPressureSystolic,
        diastolic: latestVitals.diastolic || latestVitals.bloodPressureDiastolic,
        blood_sugar: latestVitals.blood_sugar || latestVitals.glucose,
        weight: latestVitals.weight,
        heartRate: latestVitals.heart_rate || latestVitals.heartRate
      } : null,
      healthScore: recentRecords > 0 ? {
        score: Math.round(score),
        grade: score > 80 ? 'Excellent' : score > 40 ? 'Good' : 'Needs Attention',
        color: hsColor,
        status: score > 80 ? 'Great trends!' : score > 40 ? 'Keep monitoring' : 'Log more vitals',
        factors: recentRecords < 10 ? [{ label: 'Few records', impact: `-${15 - recentRecords}` }] : []
      } : null,
      riskDistribution: riskDistribution || []
    });
  } catch (error) {
    console.error('Stats overview error:', error);
    res.status(500).json({ error: 'Failed to load overview' });
  }
};

// TRENDS DATA
const getTrends = async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const records = await DailyHealthRecord.findAll({
      where: {
        userId: req.user.id,
        date: { [Op.gte]: thirtyDaysAgo }
      },
      order: [['date', 'DESC']],
      limit: Number(limit)
    });

    const trends = records.map(r => ({
      date: r.date,
      fullDate: r.date,
      weight: r.weight,
      systolic: r.systolic,
      diastolic: r.diastolic,
      glucose: r.blood_sugar || r.glucose,
      bmi: r.bmi
    }));

    res.json(trends);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ALERTS
const getAlerts = async (req, res) => {
  try {
    const latestRecord = await DailyHealthRecord.findOne({
      where: { userId: req.user.id },
      order: [['date', 'DESC'], ['createdAt', 'DESC']]
    });

    const alerts = [];
    if (latestRecord) {
      const analysis = analyzeVitalsRecord(latestRecord);
      analysis.alerts.forEach(message => {
        alerts.push({
          id: latestRecord.id,
          date: latestRecord.date,
          type: analysis.riskLevel,
          message: message,
          riskLevel: analysis.riskLevel
        });
      });
    }

    // Add medication reminders (simplified)
    const activeMeds = await Medication.count({
      where: { userId: req.user.id, active: true }
    });
    if (activeMeds > 0) {
      alerts.push({
        type: 'info',
        message: `${activeMeds} active medications need attention`
      });
    }

    res.json({ alerts: alerts.slice(0, 5) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// VITALS STATS (period: 7/30/90 days)
const getVitalsStats = async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(period));

    const records = await DailyHealthRecord.findAll({
      where: {
        userId: req.user.id,
        date: { [Op.gte]: daysAgo }
      },
      attributes: {
        exclude: ['bloodPressureSystolic', 'bloodPressureDiastolic']
      },
      order: [['date', 'DESC']]
    });

    if (records.length === 0) {
      return res.json({
        totalRecords: 0,
        periodStart: daysAgo.toISOString().split('T')[0],
        periodEnd: new Date().toISOString().split('T')[0],
        bloodPressure: null,
        glucose: null,
        weight: null
      });
    }

    // Blood Pressure Stats
    const bpRecords = records.filter(r => (r.systolic || r.bloodPressureSystolic) && (r.diastolic || r.bloodPressureDiastolic));
    const sysReadings = bpRecords.map(r => parseInt(r.systolic || r.bloodPressureSystolic));
    const diaReadings = bpRecords.map(r => parseInt(r.diastolic || r.bloodPressureDiastolic));

    // Glucose Stats
    const glucoseRecords = records.filter(r => r.blood_sugar || r.glucose);
    const glucoseReadings = glucoseRecords.map(r => parseFloat(r.blood_sugar) || parseFloat(r.glucose) || 0);

    // Weight Stats
    const weightRecords = records.filter(r => r.weight);
    const weightReadings = weightRecords.map(r => parseFloat(r.weight));

    const calculateStats = (readings) => {
      if (readings.length === 0) return null;
      const sum = readings.reduce((a, b) => a + b, 0);
      const avg = Math.round((sum / readings.length) * 10) / 10;
      const min = Math.min(...readings);
      const max = Math.max(...readings);
      return { average: avg, min, max, count: readings.length };
    };

    // Normal percentage (simplified thresholds)
    const bpNormal = sysReadings.filter((s, i) => s < 130 && diaReadings[i] < 85).length / bpRecords.length * 100 || 0;
    const glucoseNormal = glucoseReadings.filter(g => g >= 70 && g <= 126).length / glucoseRecords.length * 100 || 0;

    // Trend change (compare first/last)
    const getChange = (readings) => {
      if (readings.length < 2) return null;
      const first = readings[readings.length - 1];
      const last = readings[0];
      const diff = Math.round((last - first) * 10) / 10;
      const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'stable';
      return { direction, value: Math.abs(diff) };
    };

    res.json({
      totalRecords: records.length,
      periodStart: daysAgo.toISOString().split('T')[0],
      periodEnd: new Date().toISOString().split('T')[0],
      bloodPressure: {
        latest: bpRecords[0] ? `${bpRecords[0].systolic}/${bpRecords[0].diastolic}` : null,
        systolic: calculateStats(sysReadings),
        diastolic: calculateStats(diaReadings),
        normalPercentage: Math.round(bpNormal),
        change: getChange(sysReadings)
      },
      glucose: {
        latest: glucoseRecords[0] || null,
        stats: calculateStats(glucoseReadings),
        normalPercentage: Math.round(glucoseNormal),
        change: getChange(glucoseReadings)
      },
      weight: {
        latest: weightRecords[0]?.weight || null,
        stats: calculateStats(weightReadings),
        change: getChange(weightReadings)
      }
    });
  } catch (error) {
    console.error('Vitals stats error:', error);
    res.status(500).json({ error: 'Failed to calculate stats' });
  }
};

exports.getOverview = getOverview;
exports.getTrends = getTrends;
exports.getAlerts = getAlerts;
exports.getVitalsStats = getVitalsStats;

module.exports = {
  getOverview,
  getTrends,
  getAlerts,
  getVitalsStats
};


