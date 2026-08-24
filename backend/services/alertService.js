const HealthAlert = require('../models/HealthAlert');
const User = require('../models/User');

const BP_THRESHOLDS = {
  systolic: { low: 90, high: 140, critical: 180 },
  diastolic: { low: 60, high: 90, critical: 120 }
};

const GLUCOSE_THRESHOLDS = {
  fasting: { low: 70, high: 126, critical: 200 },
  afterMeal: { normal: 140, high: 200 }
};

const WEIGHT_CHANGE_THRESHOLD = 3;

class AlertService {
  async createAlert(userId, type, level, title, message, data = {}) {
    return await HealthAlert.create({
      userId,
      type,
      level,
      title,
      message,
      readingValue: data.readingValue || null,
      threshold: data.threshold || null
    });
  }

  async checkAndCreateBPAlert(userId, systolic, diastolic) {
    let level = 'low';
    let title = 'Blood Pressure Alert';
    let message = '';

    if (systolic >= BP_THRESHOLDS.systolic.critical || diastolic >= BP_THRESHOLDS.diastolic.critical) {
      level = 'critical';
      message = `CRITICAL: BP reading ${systolic}/${diastolic} mmHg - Seek immediate medical attention!`;
      await this.createAlert(userId, 'bp', level, title, message, { readingValue: `${systolic}/${diastolic}`, threshold: '180/120' });
    } else if (systolic >= BP_THRESHOLDS.systolic.high || diastolic >= BP_THRESHOLDS.diastolic.high) {
      level = 'high';
      message = `HIGH blood pressure detected: ${systolic}/${diastolic} mmHg. Please consult your doctor.`;
      await this.createAlert(userId, 'bp', level, title, message, { readingValue: `${systolic}/${diastolic}`, threshold: '140/90' });
    } else if (systolic >= 130 || diastolic >= 85) {
      level = 'medium';
      message = `Elevated blood pressure: ${systolic}/${diastolic} mmHg. Monitor regularly.`;
      await this.createAlert(userId, 'bp', level, title, message, { readingValue: `${systolic}/${diastolic}`, threshold: '130/85' });
    }
  }

  async checkAndCreateGlucoseAlert(userId, glucoseLevel, mealType = 'fasting') {
    let level = 'low';
    let title = 'Glucose Alert';
    let message = '';
    const thresholds = mealType === 'fasting' ? GLUCOSE_THRESHOLDS.fasting : GLUCOSE_THRESHOLDS.afterMeal;

    if (glucoseLevel >= thresholds.high * 1.5) {
      level = 'critical';
      message = `CRITICAL: Glucose reading ${glucoseLevel} mg/dL (${mealType}) - Seek immediate medical attention!`;
      await this.createAlert(userId, 'glucose', level, title, message, { readingValue: `${glucoseLevel}`, threshold: thresholds.high.toString() });
    } else if (glucoseLevel >= thresholds.high) {
      level = 'high';
      message = `HIGH glucose: ${glucoseLevel} mg/dL (${mealType}). Consult your doctor.`;
      await this.createAlert(userId, 'glucose', level, title, message, { readingValue: `${glucoseLevel}`, threshold: thresholds.high.toString() });
    } else if (glucoseLevel >= thresholds.high * 0.8) {
      level = 'medium';
      message = `Elevated glucose: ${glucoseLevel} mg/dL (${mealType}). Monitor closely.`;
      await this.createAlert(userId, 'glucose', level, title, message, { readingValue: `${glucoseLevel}`, threshold: thresholds.high.toString() });
    }
  }

  async checkAndCreateWeightAlert(userId, currentWeight, previousWeight) {
    if (!previousWeight) return;
    
    const change = currentWeight - previousWeight;
    const percentChange = Math.abs(change / previousWeight * 100);

    if (percentChange > WEIGHT_CHANGE_THRESHOLD * 2) {
      const direction = change > 0 ? 'gain' : 'loss';
      await this.createAlert(userId, 'weight', 'high', 'Rapid Weight Change', 
        `Significant ${direction} of ${Math.abs(change).toFixed(1)} kg detected. Please consult your doctor.`,
        { readingValue: `${currentWeight} kg`, threshold: `${previousWeight} kg` }
      );
    } else if (percentChange > WEIGHT_CHANGE_THRESHOLD) {
      const direction = change > 0 ? 'increase' : 'decrease';
      await this.createAlert(userId, 'weight', 'medium', 'Weight Change Detected', 
        `${direction.charAt(0).toUpperCase() + direction.slice(1)} of ${Math.abs(change).toFixed(1)} kg detected.`,
        { readingValue: `${currentWeight} kg`, threshold: `${previousWeight} kg` }
      );
    }
  }

  async getUserAlerts(userId, options = {}) {
    const where = { userId };
    if (options.level) where.level = options.level;
    if (options.type) where.type = options.type;
    if (options.isRead !== undefined) where.isRead = options.isRead;

    return await HealthAlert.findAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: options.limit || 50
    });
  }

  async getUnreadCount(userId) {
    return await HealthAlert.count({
      where: { userId, isRead: false }
    });
  }

  async markAsRead(alertId, userId) {
    const alert = await HealthAlert.findOne({
      where: { id: alertId, userId }
    });
    if (alert) {
      alert.isRead = true;
      await alert.save();
    }
    return alert;
  }

  async acknowledgeAlert(alertId, userId) {
    const alert = await HealthAlert.findOne({
      where: { id: alertId, userId }
    });
    if (alert) {
      alert.isAcknowledged = true;
      alert.acknowledgedAt = new Date();
      await alert.save();
    }
    return alert;
  }

  async getCriticalAlerts() {
    return await HealthAlert.findAll({
      where: { level: 'critical', isAcknowledged: false },
      order: [['createdAt', 'DESC']],
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'name', 'email']
      }]
    });
  }

  async getDoctorAlertsForPatient(patientId) {
    return await HealthAlert.findAll({
      where: { userId: patientId },
      order: [['createdAt', 'DESC']],
      limit: 20
    });
  }
}

module.exports = new AlertService();