const jwt = require('jsonwebtoken');
const User = require('../models/User');
const protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token) {
      console.log('[AUTH] No token provided for:', req.method, req.path);
      return res.status(401).json({ error: 'Not authorized. No token provided.' });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findByPk(decoded.id, { attributes: { exclude: ['password'] } });
    if (!req.user) {
      console.log('[AUTH] User not found for token id:', decoded.id);
      return res.status(401).json({ error: 'User not found.' });
    }
    console.log('[AUTH] Authenticated:', req.user.role, req.user.name, '| Path:', req.method, req.path);
    next();
  } catch (error) {
    console.error('[AUTH] Error:', error.message);
    return res.status(401).json({ error: 'Token invalid or expired.' });
  }
};
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. This route is restricted to: ${roles.join(', ')}`
      });
    }
    next();
  };
};
module.exports = { protect, restrictTo };
