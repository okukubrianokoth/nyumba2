const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

const authenticate = async (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Access token required' });
  }
  try {
    const decoded = jwt.verify(auth.substring(7), process.env.JWT_SECRET);
    const result = await query(
      'SELECT id, phone, email, full_name, role, kyc_status, is_active, is_banned FROM users WHERE id=$1',
      [decoded.id]
    );
    if (!result.rows.length) return res.status(401).json({ success: false, message: 'User not found' });
    const user = result.rows[0];
    if (!user.is_active) return res.status(403).json({ success: false, message: 'Account deactivated' });
    if (user.is_banned) return res.status(403).json({ success: false, message: 'Account suspended' });
    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

const optionalAuth = async (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return next();
  try {
    const decoded = jwt.verify(auth.substring(7), process.env.JWT_SECRET);
    const result = await query('SELECT id, phone, email, full_name, role, kyc_status FROM users WHERE id=$1', [decoded.id]);
    if (result.rows.length) req.user = result.rows[0];
  } catch (_) {}
  next();
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: 'Not authenticated' });
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: `Requires role: ${roles.join(' or ')}` });
  }
  next();
};

module.exports = {
  authenticate,
  optionalAuth,
  requireAdmin:    requireRole('admin'),
  requireLandlord: requireRole('landlord', 'admin'),
  requireTenant:   requireRole('tenant', 'admin'),
};
