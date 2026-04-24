const redisClient = require('../core/redisClient');
const metricsStore = require('../metrics/store');

module.exports = async (req, res, next, config) => {
  // Only cache GET requests
  if (req.method !== 'GET') {
    return next();
  }

  // Skip if Redis not ready
  if (redisClient.status !== 'ready') {
    return next();
  }

  // Normalize query params (stable cache key)
  const sortedQuery = new URLSearchParams(
    Object.entries(req.query).sort(([a], [b]) => a.localeCompare(b))
  ).toString();

  const key = `cache:${req.method}:${req.path}?${sortedQuery}`;

  try {
    const cachedResponse = await redisClient.get(key);
    if (cachedResponse) {
      metricsStore.incrementCacheHit();
      res.set('X-Cache', 'HIT');

      try {
        return res.json(JSON.parse(cachedResponse));
      } catch {
        return res.send(cachedResponse);
      }
    }
  } catch (err) {
    console.error('Cache get error:', err);
  }

  const originalSend = res.send.bind(res);
  let sent = false;

  res.send = async (body) => {
    if (sent) return;
    sent = true;

    // Only cache successful responses
    if (res.statusCode < 400 && body) {
      try {
        const dataToCache =
          typeof body === 'object' ? JSON.stringify(body) : body;

        await redisClient.set(key, dataToCache, 'EX', config?.ttl || 60);
      } catch (err) {
        console.error('Cache set error:', err);
      }
    }

    // Set MISS header BEFORE sending
    if (!res.get('X-Cache')) {
      res.set('X-Cache', 'MISS');
    }

    return originalSend(body);
  };

  next();
};
