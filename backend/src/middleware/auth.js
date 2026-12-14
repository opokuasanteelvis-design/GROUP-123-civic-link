const jwt = require('jsonwebtoken');
const config = require('../config');

/**
 * Verify Bearer JWT and attach user payload to req.user.
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    const payload = jwt.verify(match[1], config.jwtSecret);
    req.user = {
      id: payload.sub,
      email: payload.email,
      full_name: payload.full_name,
      role: payload.role,
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

/**
 * Restrict route access to administrator accounts.
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required.' });
  }
  return next();
}

module.exports = {
  requireAuth,
  requireAdmin,
};
