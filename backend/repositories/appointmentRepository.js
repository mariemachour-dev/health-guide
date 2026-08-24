const { Op } = require('sequelize');
const Appointment = require('../models/Appointment');
const { sequelize } = require('../config/db');
const User = require('../models/User');

class AppointmentRepository {
  async findById(id) {
    return await Appointment.findByPk(id);
  }

  async findByPatient(patientId, options = {}) {
    const where = { userId: patientId };
    if (options.status) where.status = options.status;
    if (options.dateFrom) where.date = { [Op.gte]: options.dateFrom };
    if (options.dateTo) where.date = { [Op.lte]: options.dateTo };
    
    return await Appointment.findAll({
      where,
      order: [['date', 'DESC'], ['time', 'ASC']],
      include: [
        { model: User, as: 'doctor', attributes: ['id', 'name', 'specialty', 'profilePicture'] }
      ],
      ...options
    });
  }

  async findByDoctor(doctorId, doctorName = null, options = {}) {
    const conditions = [{ doctorId }];
    if (doctorName) {
      conditions.push({ doctorName });
    } else {
      conditions.push({ doctorName: { [Op.ne]: null } });
    }
    
    const where = { [Op.or]: conditions };
    if (options.status) where.status = options.status;
    if (options.date) where.date = options.date;
    
    return await Appointment.findAll({
      where,
      order: [['date', 'ASC'], ['time', 'ASC']],
      include: [
        { model: User, as: 'patient', attributes: ['id', 'name', 'email', 'phone'] }
      ],
      ...options
    });
  }

  async findUpcomingByPatient(patientId) {
    return await Appointment.findAll({
      where: {
        userId: patientId,
        status: { [Op.in]: ['upcoming', 'confirmed'] },
        date: { [Op.gte]: new Date() }
      },
      order: [['date', 'ASC'], ['time', 'ASC']],
      include: [
        { model: User, as: 'doctor', attributes: ['id', 'name', 'specialty', 'profilePicture'] }
      ]
    });
  }

  async findTodayByDoctor(doctorId, doctorName = null) {
    const today = new Date().toISOString().split('T')[0];
    const conditions = [
      { doctorId },
      doctorName ? { doctorName } : null
    ].filter(c => c !== null);
    
    return await Appointment.findAll({
      where: {
        [Op.and]: [
          { [Op.or]: conditions },
          { date: today },
          { status: { [Op.in]: ['upcoming', 'confirmed'] } }
        ]
      },
      order: [['time', 'ASC']],
      include: [
        { model: User, as: 'patient', attributes: ['id', 'name', 'email', 'phone'] }
      ]
    });
  }

  async create(data) {
    return await Appointment.create(data);
  }

  async update(id, data) {
    const [updated] = await Appointment.update(data, { where: { id } });
    return updated ? await Appointment.findByPk(id) : null;
  }

  async delete(id) {
    return await Appointment.destroy({ where: { id } });
  }

  async countByDoctor(doctorId, status = null) {
    const { Op } = require('sequelize');
    const where = {
      [Op.or]: [
        { doctorId },
        { doctorName: doctorId.name }
      ]
    };
    if (status) where.status = status;
    return await Appointment.count({ where });
  }

  async countByPatient(patientId, status = null) {
    const where = { userId: patientId };
    if (status) where.status = status;
    return await Appointment.count({ where });
  }
}

module.exports = new AppointmentRepository();