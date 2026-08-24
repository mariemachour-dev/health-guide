const { Op } = require('sequelize');
const DailyHealthRecord = require('../models/DailyHealthRecord');
const User = require('../models/User');

class HealthRepository {
  async findByUserId(userId, options = {}) {
    const where = { userId };
    if (options.startDate) where.createdAt = { [Op.gte]: new Date(options.startDate) };
    if (options.endDate) {
      where.createdAt = where.createdAt || {};
      where.createdAt[Op.lte] = new Date(options.endDate);
    }
    if (options.type) where.type = options.type;
    
    return await DailyHealthRecord.findAll({
      where,
      order: [['createdAt', 'DESC']],
      ...options
    });
  }

  async findLatestByUser(userId, limit = 7) {
    return await DailyHealthRecord.findAll({
      where: { userId },
      order: [['createdAt', 'DESC']],
      limit
    });
  }

  async findByDateRange(userId, startDate, endDate) {
    return await DailyHealthRecord.findAll({
      where: {
        userId,
        createdAt: {
          [Op.between]: [new Date(startDate), new Date(endDate)]
        }
      },
      order: [['createdAt', 'ASC']]
    });
  }

  async findByType(userId, type, limit = 30) {
    return await DailyHealthRecord.findAll({
      where: { userId, type },
      order: [['createdAt', 'DESC']],
      limit
    });
  }

  async create(data) {
    return await DailyHealthRecord.create(data);
  }

  async update(id, data) {
    const [updated] = await DailyHealthRecord.update(data, { where: { id } });
    return updated ? await DailyHealthRecord.findByPk(id) : null;
  }

  async delete(id) {
    return await DailyHealthRecord.destroy({ where: { id } });
  }

  async getBPTrend(userId, days = 7) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const records = await DailyHealthRecord.findAll({
      where: {
        userId,
        type: 'bp',
        createdAt: { [Op.gte]: startDate }
      },
      order: [['createdAt', 'ASC']],
      attributes: ['systolic', 'diastolic', 'createdAt']
    });
    return records;
  }

  async getWeightTrend(userId, days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const records = await DailyHealthRecord.findAll({
      where: {
        userId,
        type: 'weight',
        createdAt: { [Op.gte]: startDate }
      },
      order: [['createdAt', 'ASC']],
      attributes: ['weight', 'createdAt']
    });
    return records;
  }

  async getGlucoseTrend(userId, days = 7) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const records = await DailyHealthRecord.findAll({
      where: {
        userId,
        type: 'glucose',
        createdAt: { [Op.gte]: startDate }
      },
      order: [['createdAt', 'ASC']],
      attributes: ['glucoseLevel', 'mealType', 'createdAt']
    });
    return records;
  }

  async getLatestReading(userId, type) {
    return await DailyHealthRecord.findOne({
      where: { userId, type },
      order: [['createdAt', 'DESC']]
    });
  }

  async countByUser(userId) {
    return await DailyHealthRecord.count({ where: { userId } });
  }
}

module.exports = new HealthRepository();