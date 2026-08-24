const healthRepository = require('../repositories/healthRepository');
const healthMonitoringService = require('./healthMonitoringService');
const AIPrediction = require('../models/AIPrediction');

class RiskPredictionService {
  async predictRisk(userId, inputData) {
    const { weight, bp, glucose, age, gender, history } = inputData;

    const healthReport = await healthMonitoringService.getComprehensiveHealthReport(userId);

    const riskAnalysis = this.analyzeRiskFactors(weight, bp, glucose, age, gender, history, healthReport);

    const prediction = await AIPrediction.create({
      userId,
      type: 'risk_assessment',
      inputData,
      prediction: riskAnalysis,
      riskLevel: riskAnalysis.riskLevel,
      confidenceScore: riskAnalysis.confidence,
      possibleConditions: riskAnalysis.possibleConditions,
      advice: riskAnalysis.advice,
      model: 'HealthGuide-AI-v1'
    });

    return {
      predictionId: prediction.id,
      riskLevel: riskAnalysis.riskLevel,
      riskScore: riskAnalysis.score,
      possibleConditions: riskAnalysis.possibleConditions,
      riskFactors: riskAnalysis.riskFactors,
      advice: riskAnalysis.advice,
      healthReport: healthReport.overallRisk,
      timestamp: prediction.createdAt
    };
  }

  analyzeRiskFactors(weight, bp, glucose, age, gender, history, healthReport) {
    let score = 0;
    const riskFactors = [];
    const possibleConditions = [];

    if (bp) {
      const [systolic, diastolic] = bp.split('/').map(Number);
      if (systolic >= 180 || diastolic >= 120) {
        score += 5;
        riskFactors.push('Hypertensive crisis');
        possibleConditions.push({ name: 'Hypertensive Crisis', probability: 90 });
      } else if (systolic >= 140 || diastolic >= 90) {
        score += 3;
        riskFactors.push('Hypertension');
        possibleConditions.push({ name: 'Hypertension', probability: 75 });
      } else if (systolic >= 130) {
        score += 1;
        riskFactors.push('Elevated blood pressure');
      }
    }

    if (glucose) {
      if (glucose >= 200) {
        score += 4;
        riskFactors.push('Very high blood glucose');
        possibleConditions.push({ name: 'Diabetes (Uncontrolled)', probability: 85 });
      } else if (glucose >= 126) {
        score += 3;
        riskFactors.push('High blood glucose');
        possibleConditions.push({ name: 'Diabetes', probability: 70 });
      } else if (glucose >= 100) {
        score += 1;
        riskFactors.push('Prediabetic range');
        possibleConditions.push({ name: 'Prediabetes', probability: 50 });
      }
    }

    if (weight) {
      if (weight > 100) {
        score += 2;
        riskFactors.push('Elevated weight');
      }
      if (healthReport.weight?.trend === 'increasing') {
        score += 1;
        riskFactors.push('Weight trending upward');
      }
    }

    if (age && age > 55) {
      score += 1;
      riskFactors.push('Age-related risk increase');
    }

    if (history) {
      if (history.diabetes) {
        score += 2;
        possibleConditions.push({ name: 'Diabetes Complications', probability: 40 });
      }
      if (history.heartDisease) {
        score += 2;
        possibleConditions.push({ name: 'Cardiovascular Event', probability: 30 });
      }
    }

    let riskLevel = 'LOW';
    if (score >= 7) riskLevel = 'CRITICAL';
    else if (score >= 5) riskLevel = 'HIGH';
    else if (score >= 3) riskLevel = 'MEDIUM';

    const advice = this.generateAdvice(riskLevel, riskFactors);

    return {
      score,
      riskLevel,
      riskFactors,
      possibleConditions: possibleConditions.sort((a, b) => b.probability - a.probability),
      advice,
      confidence: Math.min(95, 60 + score * 5)
    };
  }

  generateAdvice(riskLevel, riskFactors) {
    const advice = [];

    if (riskLevel === 'CRITICAL') {
      advice.push('URGENT: Seek immediate medical attention');
      advice.push('Call emergency services if experiencing chest pain, severe headache, or difficulty breathing');
    }

    if (riskLevel === 'HIGH' || riskLevel === 'CRITICAL') {
      advice.push('Schedule appointment with your doctor within 24-48 hours');
      advice.push('Monitor vitals more frequently (2-3 times daily)');
      advice.push('Avoid high-sodium and high-sugar foods');
    }

    if (riskLevel === 'MEDIUM') {
      advice.push('Schedule routine checkup within the next week');
      advice.push('Monitor diet and exercise regularly');
    }

    if (riskFactors.includes('Elevated blood pressure')) {
      advice.push('Reduce sodium intake to <2300mg/day');
      advice.push('Aim for 150 minutes of moderate exercise per week');
    }

    if (riskFactors.includes('High blood glucose')) {
      advice.push('Limit carbohydrate intake');
      advice.push('Increase fiber consumption');
      advice.push('Check glucose levels before meals and at bedtime');
    }

    if (advice.length === 0) {
      advice.push('Maintain current healthy lifestyle');
      advice.push('Continue regular health monitoring');
    }

    return advice;
  }

  async getPredictionHistory(userId, limit = 10) {
    return await AIPrediction.findAll({
      where: { userId, type: 'risk_assessment' },
      order: [['createdAt', 'DESC']],
      limit
    });
  }

  async getLatestPrediction(userId) {
    return await AIPrediction.findOne({
      where: { userId, type: 'risk_assessment' },
      order: [['createdAt', 'DESC']]
    });
  }
}

module.exports = new RiskPredictionService();