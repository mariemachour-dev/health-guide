const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const Appointment = sequelize.define('Appointment', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  patientId: { type: DataTypes.UUID, allowNull: true },
  doctorId: { type: DataTypes.UUID, allowNull: true },
  doctorName: { type: DataTypes.STRING(200), allowNull: true },
  specialty: { type: DataTypes.STRING(100) },
  date: { type: DataTypes.DATE, allowNull: false },
  time: { type: DataTypes.STRING(20), allowNull: true },
  endTime: { type: DataTypes.STRING(20), allowNull: true },
  location: { type: DataTypes.STRING(300), allowNull: true },
  notes: { type: DataTypes.TEXT, allowNull: true },
  reason: { type: DataTypes.STRING(200), allowNull: true },
  status: { type: DataTypes.ENUM('upcoming', 'confirmed', 'completed', 'cancelled', 'no-show'), defaultValue: 'upcoming' },
  reminderSent: { type: DataTypes.BOOLEAN, defaultValue: false },
  reminderTime: { type: DataTypes.DATE, allowNull: true },
  confirmedAt: { type: DataTypes.DATE, allowNull: true },
  cancelledAt: { type: DataTypes.DATE, allowNull: true },
  cancelledBy: { type: DataTypes.UUID, allowNull: true },
  cancelReason: { type: DataTypes.STRING(200), allowNull: true },
  isAvailable: { type: DataTypes.BOOLEAN, defaultValue: true },
  availabilityId: { type: DataTypes.UUID, allowNull: true },
  patientName: { type: DataTypes.STRING(200), allowNull: true },
  patientEmail: { type: DataTypes.STRING(255), allowNull: true },
  patientPhone: { type: DataTypes.STRING(20), allowNull: true },
  isPatientView: { type: DataTypes.BOOLEAN, defaultValue: true }
}, { tableName: 'appointments', timestamps: true });

const User = require('./User');

Appointment.belongsTo(User, { foreignKey: 'patientId', as: 'patient', constraints: false });
Appointment.belongsTo(User, { foreignKey: 'doctorId', as: 'doctor', constraints: false });

module.exports = Appointment;
