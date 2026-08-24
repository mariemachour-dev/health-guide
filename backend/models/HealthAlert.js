const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const HealthAlert = sequelize.define('HealthAlert', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  type: { type: DataTypes.ENUM('bp', 'glucose', 'weight', 'heart_rate', 'general'), allowNull: false },
  level: { type: DataTypes.ENUM('low', 'medium', 'high', 'critical'), allowNull: false },
  title: { type: DataTypes.STRING(200), allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false },
  readingValue: { type: DataTypes.STRING(50), allowNull: true },
  threshold: { type: DataTypes.STRING(50), allowNull: true },
  isRead: { type: DataTypes.BOOLEAN, defaultValue: false },
  isAcknowledged: { type: DataTypes.BOOLEAN, defaultValue: false },
  acknowledgedAt: { type: DataTypes.DATE, allowNull: true }
}, { tableName: 'health_alerts', timestamps: true });

const User = require('./User');

HealthAlert.belongsTo(User, { foreignKey: 'userId', as: 'user', constraints: false });

module.exports = HealthAlert;