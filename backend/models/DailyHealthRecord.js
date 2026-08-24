const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const DailyHealthRecord = sequelize.define('DailyHealthRecord', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  systolic: { type: DataTypes.INTEGER, allowNull: true },
  diastolic: { type: DataTypes.INTEGER, allowNull: true },
  heart_rate: { type: DataTypes.INTEGER, allowNull: true },
  temperature: { type: DataTypes.DECIMAL(4,1), allowNull: true },
  oxygen: { type: DataTypes.INTEGER, allowNull: true },
  weight: { type: DataTypes.DECIMAL(5, 1), allowNull: true },
  height: { type: DataTypes.DECIMAL(5, 1), allowNull: true },
  bmi: { type: DataTypes.DECIMAL(4, 1), allowNull: true },
  blood_sugar: { type: DataTypes.DECIMAL(6, 1), allowNull: true },
  glucose: { type: DataTypes.DECIMAL(6, 1), allowNull: true },
  glucoseType: { type: DataTypes.STRING(20), allowNull: true },
  steps: { type: DataTypes.INTEGER, allowNull: true },
  sleepHours: { type: DataTypes.DECIMAL(4, 1), allowNull: true },
  waterIntake: { type: DataTypes.INTEGER, allowNull: true },
  mood: { type: DataTypes.ENUM('happy', 'neutral', 'sad', 'anxious', 'stressed'), allowNull: true },
  stressLevel: { type: DataTypes.INTEGER, allowNull: true },
  notes: { type: DataTypes.TEXT, allowNull: true },
  type: { type: DataTypes.ENUM('bp', 'weight', 'glucose', 'general'), defaultValue: 'general' }
}, {
  tableName: 'daily_health_records',
  timestamps: true,
  indexes: [
    { fields: ['userId', 'date'] }
  ]
});

const User = require('./User');

DailyHealthRecord.belongsTo(User, { foreignKey: 'userId', as: 'user', constraints: false });

module.exports = DailyHealthRecord;