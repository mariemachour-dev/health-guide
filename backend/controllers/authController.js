const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const signToken = (id) => {
  if (!process.env.JWT_SECRET) { throw new Error('JWT_SECRET environment variable is required'); }
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
};

// Password validation function that returns detailed feedback
const validatePassword = (password) => {
  const issues = [];
  
  // Check minimum length
  if (password.length < 8) {
    issues.push('Must be at least 8 characters long');
  }
  // Check for uppercase letter
  if (!/[A-Z]/.test(password)) {
    issues.push('Must contain at least one uppercase letter (A-Z)');
  }
  // Check for lowercase letter
  if (!/[a-z]/.test(password)) {
    issues.push('Must contain at least one lowercase letter (a-z)');
  }
  // Check for number
  if (!/\d/.test(password)) {
    issues.push('Must contain at least one number (0-9)');
  }
  // Check for special character
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    issues.push('Must contain at least one special character (!@#$%^&*...)');
  }
  
  return issues;
};

exports.register = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) { return res.status(400).json({ errors: errors.array() }); }
    const { email, password, role, name, dateOfBirth, gender, medicalLicense, specialty } = req.body;
    
    // Validate password with detailed feedback
    const passwordIssues = validatePassword(password);
    if (passwordIssues.length > 0) {
      return res.status(400).json({ 
        error: 'Password does not meet requirements',
        passwordIssues: passwordIssues,
        requirements: {
          minLength: 8,
          uppercase: true,
          lowercase: true,
          number: true,
          specialChar: true
        }
      });
    }
    
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) { return res.status(400).json({ error: 'Email already in use.' }); }
    const user = await User.create({ email, password, role, name, dateOfBirth, gender, medicalLicense, specialty });
    const token = signToken(user.id);
    res.status(201).json({ message: 'Account created successfully.', token, user: { id: user.id, name: user.name, email: user.email, role: user.role }, isNewUser: true });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) { return res.status(400).json({ error: 'Please provide email and password.' }); }
    const user = await User.findOne({ where: { email } });
    if (!user || !(await user.comparePassword(password))) { return res.status(401).json({ error: 'Invalid email or password.' }); }
    const token = signToken(user.id);
    res.json({ message: 'Login successful.', token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
exports.getMe = async (req, res) => { res.json({ user: req.user }); };
exports.updateProfile = async (req, res) => {
  try {
    const allowed = ['dateOfBirth', 'gender', 'profilePicture', 'specialty', 'phone'];
    const updates = {};
    allowed.forEach(field => { if (req.body[field] !== undefined) updates[field] = req.body[field]; });
    await User.update(updates, { where: { id: req.user.id } });
    const user = await User.findByPk(req.user.id, { attributes: { exclude: ['password'] } });
    res.json({ message: 'Profile updated.', user });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    
    // Validate new password
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    
    user.password = newPassword;
    await user.save();
    
    res.json({ message: 'Password changed successfully' });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
