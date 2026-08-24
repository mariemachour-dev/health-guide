const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const ChatMessage = sequelize.define('ChatMessage', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  sessionId: { type: DataTypes.UUID, allowNull: false },
  sender: { type: DataTypes.ENUM('user', 'ai', 'doctor'), allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false },
  imageUrl: { type: DataTypes.STRING(500), allowNull: true },
  timestamp: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, { 
  tableName: 'chat_messages',
  timestamps: false
});

module.exports = ChatMessage;