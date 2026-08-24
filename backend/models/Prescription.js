const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const Prescription = sequelize.define('Prescription', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  patientId: { type: DataTypes.UUID, allowNull: false },
  doctorId: { type: DataTypes.UUID, allowNull: false },
  medicationName: { type: DataTypes.STRING(200), allowNull: false },
  dosage: { type: DataTypes.STRING(100), allowNull: false },
  frequency: { type: DataTypes.STRING(100), allowNull: false },
  duration: { type: DataTypes.STRING(100) },
  instructions: { type: DataTypes.TEXT },
  startDate: { type: DataTypes.DATEONLY, allowNull: false },
  endDate: { type: DataTypes.DATEONLY },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  status: { type: DataTypes.ENUM('active', 'completed', 'cancelled'), defaultValue: 'active' },
  notes: { type: DataTypes.TEXT }
}, { tableName: 'prescriptions', timestamps: true });

const User = require('./User');

Prescription.belongsTo(User, { foreignKey: 'patientId', as: 'patient', constraints: false });
Prescription.belongsTo(User, { foreignKey: 'doctorId', as: 'doctor', constraints: false });

module.exports = Prescription;
