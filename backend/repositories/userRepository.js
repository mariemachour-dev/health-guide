const { Op } = require('sequelize');
const User = require('../models/User');
const { sequelize } = require('../config/db');

class UserRepository {
  async findById(id) {
    return await User.findByPk(id, { attributes: { exclude: ['password'] } });
  }

  async findByIdWithPassword(id) {
    return await User.findByPk(id);
  }

  async findByEmail(email) {
    return await User.findOne({ where: { email } });
  }

  async findAllPatients(options = {}) {
    const where = { role: 'patient' };
    if (options.search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${options.search}%` } },
        { email: { [Op.like]: `%${options.search}%` } }
      ];
    }
    return await User.findAll({
      where,
      attributes: { exclude: ['password'] },
      order: [['createdAt', 'DESC']],
      ...options
    });
  }

  async findAllDoctors(options = {}) {
    const where = { role: 'doctor' };
    if (options.specialty) where.specialty = options.specialty;
    if (options.search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${options.search}%` } },
        { specialty: { [Op.like]: `%${options.search}%` } }
      ];
    }
    return await User.findAll({
      where,
      attributes: { exclude: ['password'] },
      order: [['name', 'ASC']],
      ...options
    });
  }

  async findDoctorById(id) {
    return await User.findOne({
      where: { id, role: 'doctor' },
      attributes: { exclude: ['password'] }
    });
  }

  async create(data) {
    return await User.create(data);
  }

  async update(id, data) {
    const [updated] = await User.update(data, { where: { id } });
    return updated ? await User.findByPk(id, { attributes: { exclude: ['password'] } }) : null;
  }

  async delete(id) {
    return await User.destroy({ where: { id } });
  }

  async countPatients() {
    return await User.count({ where: { role: 'patient' } });
  }

  async countDoctors() {
    return await User.count({ where: { role: 'doctor' } });
  }
}

module.exports = new UserRepository();