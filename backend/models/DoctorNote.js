const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const DoctorNote = sequelize.define('DoctorNote', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  patientId: { type: DataTypes.UUID, allowNull: false },
  doctorId: { type: DataTypes.UUID, allowNull: false },
  appointmentId: { type: DataTypes.UUID, allowNull: true },
  type: { type: DataTypes.ENUM('general', 'diagnosis', 'treatment', 'follow_up', 'observation'), defaultValue: 'general' },
  content: { type: DataTypes.TEXT, allowNull: false },
  isPrivate: { type: DataTypes.BOOLEAN, defaultValue: true },
  isPinned: { type: DataTypes.BOOLEAN, defaultValue: false }
}, { tableName: 'doctor_notes', timestamps: true });

const User = require('./User');

DoctorNote.belongsTo(User, { foreignKey: 'patientId', as: 'patient', constraints: false });
DoctorNote.belongsTo(User, { foreignKey: 'doctorId', as: 'doctor', constraints: false });

module.exports = DoctorNote;