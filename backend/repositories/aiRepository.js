const { Op } = require('sequelize');
const AIReport = require('../models/AIReport');

class AIRepository {
  async findById(id) {
    return await AIReport.findByPk(id);
  }

  async findByUser(userId, options = {}) {
    const where = { userId };
    if (options.riskLevel) where.riskLevel = options.riskLevel;
    if (options.inputType) where.inputType = options.inputType;
    if (options.reviewed !== undefined) where.reviewedByDoctor = options.reviewed;

    return await AIReport.findAll({
      where,
      order: [['createdAt', 'DESC']],
      ...options
    });
  }

  async findPendingReviews(doctorId = null) {
    const where = { reviewedByDoctor: false };
    if (doctorId) where.doctorId = doctorId;
    
    return await AIReport.findAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: 50,
      include: [{
        model: require('../models/User'),
        as: 'patient',
        attributes: ['id', 'name', 'email']
      }]
    });
  }

  async findCriticalUnreviewed() {
    return await AIReport.findAll({
      where: {
        riskLevel: 'critical',
        reviewedByDoctor: false
      },
      order: [['createdAt', 'DESC']],
      limit: 20
    });
  }

  async create(data) {
    return await AIReport.create(data);
  }

  async update(id, data) {
    const [updated] = await AIReport.update(data, { where: { id } });
    return updated ? await AIReport.findByPk(id) : null;
  }

  async reviewReport(id, doctorId, notes, validation) {
    return await AIReport.update({
      reviewedByDoctor: true,
      doctorId,
      doctorNotes: notes,
      doctorValidation: validation,
      reviewed_at: new Date()
    }, { where: { id } });
  }

  async countPending() {
    return await AIReport.count({ where: { reviewedByDoctor: false } });
  }

  async countCritical() {
    return await AIReport.count({ where: { riskLevel: 'critical', reviewedByDoctor: false } });
  }
}

module.exports = new AIRepository();