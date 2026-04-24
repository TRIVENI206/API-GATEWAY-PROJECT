/*
 * TESTING CIRCUIT BREAKER:
 * 1. Start gateway with upstream on port 3001
 * 2. Stop the upstream (kill port 3001)
 * 3. Send 3+ requests to /users — each returns 500 (upstream error)
 * 4. On the 4th request — circuit opens, returns 503 immediately
 * 5. Wait 20 seconds — circuit moves to HALF-OPEN
 * 6. Send one request — if upstream still down, goes back to OPEN
 *                      — if upstream back up, resets to CLOSED
 * 7. Check state anytime at GET /admin/circuit-state (added in Admin API step)
 */

const metricsStore = require('../metrics/store');

const state = {};

function getState(upstream) {
  if (!state[upstream]) {
    state[upstream] = {
      status: 'CLOSED',
      failures: 0,
      lastFailure: null
    };
  }
  return state[upstream];
}

function getCircuitState() {
  return state;
}

async function circuitBreaker(req, res, next, config) {
  const upstream = req.upstreamTarget;
  const circuit = getState(upstream);
  const threshold = config?.threshold || 5;
  const timeoutMs = (config?.timeout || 30) * 1000;

  if (circuit.status === 'OPEN') {
    if (Date.now() - circuit.lastFailure > timeoutMs) {
      circuit.status = 'HALF-OPEN';
    } else {
      metricsStore.incrementCircuitOpen();
      return res.status(503).json({
        error: 'Service unavailable',
        reason: 'Circuit breaker open',
        upstream: upstream
      });
    }
  }

  res.on('finish', () => {
    if (res.statusCode >= 500) {
      circuit.failures++;
      circuit.lastFailure = Date.now();
      if (circuit.status === 'HALF-OPEN' || circuit.failures >= threshold) {
        circuit.status = 'OPEN';
      }
    } else {
      if (circuit.status === 'HALF-OPEN') {
        circuit.status = 'CLOSED';
        circuit.failures = 0;
      }
    }
  });

  next();
}

module.exports = circuitBreaker;
module.exports.getCircuitState = getCircuitState;
