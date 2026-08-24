const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const MedicationLog = sequelize.define('MedicationLog', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  medicationId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  scheduledTime: { type: DataTypes.DATE, allowNull: false },
  takenAt: { type: DataTypes.DATE, allowNull: true },
  status: { type: DataTypes.ENUM('pending', 'taken', 'missed', 'skipped'), defaultValue: 'pending' },
  notes: { type: DataTypes.TEXT, allowNull: true }
}, { tableName: 'medication_logs', timestamps: true });

module.exports = MedicationLog;