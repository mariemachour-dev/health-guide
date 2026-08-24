const healthRepository = require('../repositories/healthRepository');

const BP_THRESHOLDS = {
  systolic: { low: 90, normal: 120, elevated: 130, high: 140, crisis: 180 },
  diastolic: { low: 60, normal: 80, elevated: 85, high: 90, crisis: 120 }
};

const GLUCOSE_THRESHOLDS = {
  fasting: { low: 70, normal: 100, prediabetic: 126, diabetic: 126 },
  afterMeal: { normal: 140, prediabetic: 200, diabetic: 200 }
};

const WEIGHT_CHANGE_THRESHOLD = 2.5;

class HealthMonitoringService {
  async analyzeBPTrend(userId, days = 7) {
    const records = await healthRepository.getBPTrend(userId, days);
    if (records.length < 2) {
      return { trend: 'insufficient_data', message: 'Need more readings to analyze trend' };
    }

    const systolicValues = records.map(r => r.systolic).filter(Boolean);
    const diastolicValues = records.map(r => r.diastolic).filter(Boolean);

    if (systolicValues.length === 0) {
      return { trend: 'no_data', message: 'No blood pressure readings found' };
    }

    const avgSystolic = systolicValues.reduce((a, b) => a + b, 0) / systolicValues.length;
    const avgDiastolic = diastolicValues.length > 0 
      ? diastolicValues.reduce((a, b) => a + b, 0) / diastolicValues.length 
      : 0;

    const firstValue = systolicValues[0];
    const lastValue = systolicValues[systolicValues.length - 1];
    const change = lastValue - firstValue;
    const percentChange = (change / firstValue) * 100;

    let trend = 'stable';
    if (change > 10) trend = 'increasing';
    else if (change < -10) trend = 'decreasing';

    let status = 'normal';
    if (avgSystolic >= BP_THRESHOLDS.systolic.crisis || avgDiastolic >= BP_THRESHOLDS.diastolic.crisis) {
      status = 'critical';
    } else if (avgSystolic >= BP_THRESHOLDS.systolic.high || avgDiastolic >= BP_THRESHOLDS.diastolic.high) {
      status = 'high';
    } else if (avgSystolic >= BP_THRESHOLDS.systolic.elevated) {
      status = 'elevated';
    }

    return {
      trend,
      status,
      avgSystolic: Math.round(avgSystolic),
      avgDiastolic: Math.round(avgDiastolic),
      change: Math.round(change),
      percentChange: Math.round(percentChange * 10) / 10,
      readings: records.length,
      message: this.getBPMessage(trend, status, change)
    };
  }

  getBPMessage(trend, status, change) {
    if (status === 'critical') {
      return '⚠️ CRITICAL: Your blood pressure is dangerously high. Seek immediate medical attention.';
    }
    if (status === 'high') {
      return '⚠️ HIGH BP detected. Consider lifestyle changes and consult your doctor.';
    }
    if (trend === 'increasing' && change > 15) {
      return `Your blood pressure has increased by ${change} mmHg over the period. Monitor closely.`;
    }
    if (trend === 'decreasing' && change < -15) {
      return `Your blood pressure has decreased by ${Math.abs(change)} mmHg. Keep up the good work!`;
    }
    return 'Your blood pressure is within normal range.';
  }

  async analyzeGlucoseTrend(userId, days = 7) {
    const records = await healthRepository.getGlucoseTrend(userId, days);
    const fastingReadings = records.filter(r => r.mealType === 'fasting');
    const postMealReadings = records.filter(r => r.mealType === 'after_meal');

    if (fastingReadings.length === 0 && postMealReadings.length === 0) {
      return { trend: 'insufficient_data', message: 'Need more glucose readings to analyze trend' };
    }

    let status = 'normal';
    let riskFactors = [];

    if (fastingReadings.length > 0) {
      const avgFasting = fastingReadings.reduce((a, r) => a + r.glucoseLevel, 0) / fastingReadings.length;
      if (avgFasting >= GLUCOSE_THRESHOLDS.fasting.diabetic) {
        status = 'high';
        riskFactors.push('Fasting glucose consistently high - possible diabetes');
      } else if (avgFasting >= GLUCOSE_THRESHOLDS.fasting.prediabetic) {
        status = 'prediabetic';
        riskFactors.push('Fasting glucose in prediabetic range');
      }
    }

    if (postMealReadings.length > 0) {
      const avgPostMeal = postMealReadings.reduce((a, r) => a + r.glucoseLevel, 0) / postMealReadings.length;
      if (avgPostMeal >= GLUCOSE_THRESHOLDS.afterMeal.diabetic) {
        status = status === 'high' ? 'high' : 'prediabetic';
        riskFactors.push('Post-meal glucose consistently high');
      }
    }

    return {
      status,
      riskFactors,
      fastingAvg: fastingReadings.length > 0 
        ? Math.round(fastingReadings.reduce((a, r) => a + r.glucoseLevel, 0) / fastingReadings.length) 
        : null,
      postMealAvg: postMealReadings.length > 0 
        ? Math.round(postMealReadings.reduce((a, r) => a + r.glucoseLevel, 0) / postMealReadings.length) 
        : null,
      readings: records.length,
      message: riskFactors.length > 0 
        ? riskFactors.join(' ') 
        : 'Glucose levels within normal range.'
    };
  }

  async analyzeWeightTrend(userId, days = 30) {
    const records = await healthRepository.getWeightTrend(userId, days);
    if (records.length < 2) {
      return { trend: 'insufficient_data', message: 'Need more weight readings to analyze trend' };
    }

    const weights = records.map(r => r.weight).filter(Boolean);
    if (weights.length === 0) {
      return { trend: 'no_data', message: 'No weight readings found' };
    }

    const firstWeight = weights[0];
    const lastWeight = weights[weights.length - 1];
    const change = lastWeight - firstWeight;
    const percentChange = Math.abs(change / firstWeight * 100);

    let trend = 'stable';
    let status = 'normal';

    if (change > WEIGHT_CHANGE_THRESHOLD) {
      trend = 'increasing';
      status = percentChange > 5 ? 'concern' : 'slight_increase';
    } else if (change < -WEIGHT_CHANGE_THRESHOLD) {
      trend = 'decreasing';
      status = percentChange > 5 ? 'concern' : 'slight_decrease';
    }

    return {
      trend,
      status,
      currentWeight: lastWeight,
      startingWeight: firstWeight,
      change: Math.round(change * 10) / 10,
      percentChange: Math.round(percentChange * 10) / 10,
      readings: records.length,
      message: this.getWeightMessage(trend, status, change)
    };
  }

  getWeightMessage(trend, status, change) {
    if (status === 'concern') {
      if (change > 0) {
        return `Significant weight gain of ${Math.abs(change)} kg detected. Consider reviewing your diet and exercise routine.`;
      } else {
        return `Significant weight loss of ${Math.abs(change)} kg detected. Consult your doctor if unintentional.`;
      }
    }
    if (trend === 'increasing') {
      return `Slight weight increase of ${Math.round(change * 10) / 10} kg. Monitor your diet.`;
    }
    if (trend === 'decreasing') {
      return `Slight weight decrease of ${Math.abs(change).toFixed(1)} kg. Keep up the healthy habits!`;
    }
    return 'Weight is stable. Good job maintaining!';
  }

  async getComprehensiveHealthReport(userId) {
    const [bpAnalysis, glucoseAnalysis, weightAnalysis] = await Promise.all([
      this.analyzeBPTrend(userId),
      this.analyzeGlucoseTrend(userId),
      this.analyzeWeightTrend(userId)
    ]);

    const overallRisk = this.calculateOverallRisk(bpAnalysis, glucoseAnalysis, weightAnalysis);

    return {
      timestamp: new Date(),
      bloodPressure: bpAnalysis,
      glucose: glucoseAnalysis,
      weight: weightAnalysis,
      overallRisk,
      recommendations: this.generateRecommendations(overallRisk)
    };
  }

  calculateOverallRisk(bp, glucose, weight) {
    let riskScore = 0;
    const factors = [];

    if (bp.status === 'critical') { riskScore += 5; factors.push('Critical BP'); }
    else if (bp.status === 'high') { riskScore += 3; factors.push('High BP'); }
    else if (bp.status === 'elevated') { riskScore += 1; factors.push('Elevated BP'); }

    if (glucose.status === 'high') { riskScore += 4; factors.push('High glucose'); }
    else if (glucose.status === 'prediabetic') { riskScore += 2; factors.push('Prediabetic glucose'); }

    if (weight.status === 'concern') { riskScore += 2; factors.push('Weight concern'); }

    if (riskScore >= 7) return { level: 'HIGH', score: riskScore, factors };
    if (riskScore >= 4) return { level: 'MEDIUM', score: riskScore, factors };
    if (riskScore >= 1) return { level: 'LOW', score: riskScore, factors };
    return { level: 'NORMAL', score: riskScore, factors: [] };
  }

  generateRecommendations(overallRisk) {
    const recommendations = [];
    if (overallRisk.level === 'HIGH') {
      recommendations.push('URGENT: Schedule appointment with your doctor immediately');
      recommendations.push('Monitor blood pressure and glucose more frequently');
    }
    if (overallRisk.level === 'MEDIUM') {
      recommendations.push('Review lifestyle factors affecting your health');
      recommendations.push('Consider scheduling a routine checkup');
    }
    recommendations.push('Continue regular health monitoring');
    return recommendations;
  }
}

module.exports = new HealthMonitoringService();