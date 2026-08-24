const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const ChatSession = sequelize.define('ChatSession', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  doctorId: { type: DataTypes.UUID, allowNull: true },
  title: { type: DataTypes.STRING(200), defaultValue: 'Health Consultation' },
  category: { type: DataTypes.STRING(50), defaultValue: 'general' },
  resolved: { type: DataTypes.BOOLEAN, defaultValue: false }
}, { tableName: 'chat_sessions', timestamps: true });

module.exports = ChatSession;