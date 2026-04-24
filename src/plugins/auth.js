const jwt = require('jsonwebtoken');
const metricsStore = require('../metrics/store');

module.exports = (req, res, next, config) => {
  const apiKey = req.headers['x-api-key'];
  if (apiKey && apiKey === process.env.API_KEY) {
    return next();
  }

  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      jwt.verify(token, process.env.JWT_SECRET);
      return next();
    } catch (err) {
      // Invalid token, fall through to 401
    }
  }

  metricsStore.incrementAuthFailure();
  res.status(401).json({ error: 'Unauthorized' });
};
