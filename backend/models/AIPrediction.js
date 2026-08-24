const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const AIPrediction = sequelize.define('AIPrediction', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  type: { type: DataTypes.ENUM('risk_assessment', 'trend_prediction', 'health_score', 'complication_risk'), allowNull: false },
  inputData: { type: DataTypes.JSON, allowNull: false },
  prediction: { type: DataTypes.JSON, allowNull: false },
  riskLevel: { type: DataTypes.ENUM('low', 'medium', 'high', 'critical'), allowNull: true },
  confidenceScore: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
  possibleConditions: { type: DataTypes.JSON, allowNull: true },
  advice: { type: DataTypes.TEXT, allowNull: true },
  model: { type: DataTypes.STRING(100), allowNull: true },
  isValid: { type: DataTypes.BOOLEAN, defaultValue: null },
  validatedAt: { type: DataTypes.DATE, allowNull: true },
  validatedBy: { type: DataTypes.UUID, allowNull: true }
}, { tableName: 'ai_predictions', timestamps: true });

const User = require('./User');

AIPrediction.belongsTo(User, { foreignKey: 'userId', as: 'user', constraints: false });

module.exports = AIPrediction;