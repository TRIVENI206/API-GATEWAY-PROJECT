/*
 * ADMIN API - TESTING GUIDE:
 *
 * GET  http://localhost:9000/admin/routes
 *   → Returns all configured routes and their plugins
 *
 * GET  http://localhost:9000/admin/metrics
 *   → Returns live traffic metrics (requests, cache hits, rate limits, etc.)
 *
 * GET  http://localhost:9000/admin/circuit-state
 *   → Returns circuit breaker state per upstream (OPEN / CLOSED / HALF-OPEN)
 *
 * POST http://localhost:9000/admin/plugins/auth/toggle
 *   → Disables the auth plugin at runtime without restarting the gateway
 *   → Call again to re-enable it
 *
 * GET  http://localhost:9000/admin/plugins/status
 *   → Shows enabled/disabled status of all plugins
 *
 * POST http://localhost:9000/admin/circuit-state/http%3A%2F%2Flocalhost%3A3001/reset
 *   → Manually resets the circuit breaker for http://localhost:3001
 *   → Upstream URL must be URL-encoded
 */

require('dotenv').config();
const express = require('express');
const metricsStore = require('./metrics/store');
const { getCircuitState } = require('./plugins/circuitBreaker');
const { loadConfig } = require('./config/loader');

const adminApp = express();
adminApp.use(express.json());

const ADMIN_PORT = process.env.ADMIN_PORT || 9000;
const disabledPlugins = new Set();

adminApp.get('/admin/routes', (req, res) => {
  const freshConfig = loadConfig();
  res.json(freshConfig.routes || []);
});

adminApp.get('/admin/metrics', (req, res) => {
  res.json(metricsStore.getMetrics());
});

adminApp.get('/admin/circuit-state', (req, res) => {
  res.json(getCircuitState());
});

adminApp.post('/admin/plugins/:name/toggle', (req, res) => {
  const name = req.params.name;
  if (disabledPlugins.has(name)) {
    disabledPlugins.delete(name);
    res.json({ plugin: name, status: 'enabled' });
  } else {
    disabledPlugins.add(name);
    res.json({ plugin: name, status: 'disabled' });
  }
});

adminApp.get('/admin/plugins/status', (req, res) => {
  const knownPlugins = ['logger', 'auth', 'rateLimiter', 'cache', 'circuitBreaker'];
  const status = {};
  knownPlugins.forEach(name => {
    status[name] = disabledPlugins.has(name) ? 'disabled' : 'enabled';
  });
  res.json(status);
});

adminApp.post('/admin/circuit-state/:upstream/reset', (req, res) => {
  const upstream = decodeURIComponent(req.params.upstream);
  const circuitState = getCircuitState();
  if (circuitState[upstream]) {
    circuitState[upstream].status = 'CLOSED';
    circuitState[upstream].failures = 0;
    circuitState[upstream].lastFailure = null;
    res.json({ reset: true, upstream });
  } else {
    res.status(404).json({ error: 'Upstream not found' });
  }
});

adminApp.listen(ADMIN_PORT, () => {
  console.log(`Admin API running on port ${ADMIN_PORT}`);
});

module.exports = { adminApp, disabledPlugins };
