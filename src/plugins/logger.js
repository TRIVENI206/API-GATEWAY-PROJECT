const fs = require('fs');
const path = require('path');
const metricsStore = require('../metrics/store');

module.exports = async (req, res, next, config) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    metricsStore.addResponseTime(duration);

    const target = req.upstreamTarget ?? 'unknown';
    const logLine = JSON.stringify({
      request_id: req.headers['x-request-id'] || 'unknown',
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.originalUrl || req.url,
      status: res.statusCode,
      duration_ms: duration,
      upstream: target
    }) + '\n';
    
    const logPath = path.join(__dirname, '../../logs/access.log');
    
    fs.mkdir(path.dirname(logPath), { recursive: true }, () => {
      fs.appendFile(logPath, logLine, (err) => {
        if (err) console.error('Log append error:', err);
      });
    });
  });

  next();
};
