const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const { sequelize } = require('../config/db');
const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(100), allowNull: true },
  email: { type: DataTypes.STRING(255), allowNull: false, unique: true, validate: { isEmail: true } },
  password: { type: DataTypes.STRING(255), allowNull: false },
  role: { type: DataTypes.ENUM('patient', 'doctor', 'admin'), defaultValue: 'patient' },
  dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true },
  gender: { type: DataTypes.ENUM('male', 'female', 'other'), allowNull: true },
  medicalLicense: { type: DataTypes.STRING(100), allowNull: true },
  specialty: { type: DataTypes.STRING(100), allowNull: true },
  isVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
  profilePicture: { type: DataTypes.TEXT('long'), allowNull: true },
  phone: { type: DataTypes.STRING(20), allowNull: true },
  completedPatients: { type: DataTypes.INTEGER, defaultValue: 0 },
  // Doctor profile extended fields
  clinicName: { type: DataTypes.STRING(200), allowNull: true },
  bio: { type: DataTypes.TEXT, allowNull: true },
  experienceYears: { type: DataTypes.INTEGER, allowNull: true },
  consultationDuration: { type: DataTypes.INTEGER, defaultValue: 30 },
  messagingEnabled: { type: DataTypes.BOOLEAN, defaultValue: true },
  videoConsultationEnabled: { type: DataTypes.BOOLEAN, defaultValue: false },
  // Availability stored as JSON
  availability: { type: DataTypes.JSONB, allowNull: true, defaultValue: {} }
}, {
  tableName: 'users',
  timestamps: true,
  hooks: {
    beforeCreate: async (user) => { user.password = await bcrypt.hash(user.password, 12); },
    beforeUpdate: async (user) => { if (user.changed('password')) { user.password = await bcrypt.hash(user.password, 12); } }
  }
});
User.prototype.comparePassword = async function (candidatePassword) { return await bcrypt.compare(candidatePassword, this.password); };
module.exports = User;
