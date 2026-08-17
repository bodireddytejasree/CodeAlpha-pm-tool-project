// middleware/auth.js
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

function verifyToken(token) {
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

function getUserFromHeader(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  return verifyToken(token);
}

function requireAuth(req, res, next) {
  const user = getUserFromHeader(req);
  if (!user) {
    return res.status(401).json({ error: 'Not logged in. Please log in first.' });
  }
  req.user = user;
  next();
}

function optionalAuth(req, res, next) {
  req.user = getUserFromHeader(req);
  next();
}

module.exports = { requireAuth, optionalAuth, verifyToken, JWT_SECRET };
