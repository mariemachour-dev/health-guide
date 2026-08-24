const express = require('express');
const router = express.Router();
const riskPredictionService = require('../services/riskPredictionService');
const healthMonitoringService = require('../services/healthMonitoringService');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/predict-risk', authMiddleware, async (req, res, next) => {
  const { weight, bp, glucose, age, gender, history } = req.body;
  
  if (!weight || typeof weight !== 'number') {
    return res.status(400).json({ error: 'Weight must be a number' });
  }
  if (!bp || !/^\d+\/\d+$/.test(bp)) {
    return res.status(400).json({ error: 'BP must be in format systolic/diastolic' });
  }
  if (!glucose || typeof glucose !== 'number') {
    return res.status(400).json({ error: 'Glucose must be a number' });
  }
  
  try {
    const prediction = await riskPredictionService.predictRisk(req.user.id, {
      weight,
      bp,
      glucose,
      age: age || req.user.age,
      gender: gender || req.user.gender,
      history
    });

    res.json(prediction);
  } catch (error) {
    next(error);
  }
});

router.get('/health-trends', authMiddleware, async (req, res, next) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const [bpAnalysis, glucoseAnalysis, weightAnalysis] = await Promise.all([
      healthMonitoringService.analyzeBPTrend(req.user.id, days),
      healthMonitoringService.analyzeGlucoseTrend(req.user.id, days),
      healthMonitoringService.analyzeWeightTrend(req.user.id, days * 4)
    ]);

    res.json({
      bloodPressure: bpAnalysis,
      glucose: glucoseAnalysis,
      weight: weightAnalysis,
      timestamp: new Date()
    });
  } catch (error) {
    next(error);
  }
});

router.get('/health-report', authMiddleware, async (req, res, next) => {
  try {
    const report = await healthMonitoringService.getComprehensiveHealthReport(req.user.id);
    res.json(report);
  } catch (error) {
    next(error);
  }
});

module.exports = router;