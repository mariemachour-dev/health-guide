const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const User = require('./User');

const Document = sequelize.define('Document', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  uploadedBy: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT },
  type: { type: DataTypes.ENUM('radiology', 'lab_result', 'prescription', 'report', 'other'), defaultValue: 'other' },
  filePath: { type: DataTypes.STRING, allowNull: false },
  fileName: { type: DataTypes.STRING, allowNull: false },
  fileType: { type: DataTypes.STRING },
  fileSize: { type: DataTypes.INTEGER },
  isPrivate: { type: DataTypes.BOOLEAN, defaultValue: true }
});

User.hasMany(Document, { foreignKey: 'userId', constraints: false });
Document.belongsTo(User, { foreignKey: 'userId', as: 'patient', constraints: false });
Document.belongsTo(User, { foreignKey: 'uploadedBy', as: 'uploader', constraints: false });

module.exports = Document;