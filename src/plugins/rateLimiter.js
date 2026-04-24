const redisClient = require('../core/redisClient');
const metricsStore = require('../metrics/store');

module.exports = async (req, res, next, config) => {
  if (redisClient.status !== 'ready') {
    return next();
  }

  try {
    const identifier =
      req.headers['x-api-key'] ||
      req.headers['x-forwarded-for'] ||
      req.ip;
    const key = `rate:${identifier}`;
    const now = Date.now();
    const windowMs = (config?.window || 60) * 1000;
    const limit = config?.limit || 5;

    await redisClient.zremrangebyscore(key, 0, now - windowMs);
    await redisClient.zadd(key, now, `${now}-${Math.random()}`);
    const count = await redisClient.zcard(key);
    if (count === 1) {
      await redisClient.expire(key, 60);
    }

    if (count > limit) {
      metricsStore.incrementRateLimited();
      res.set('Retry-After', '60');
      res.status(429).json({ error: 'Too Many Requests' });
      return;
    }

    if (!res.headersSent) {
      next();
    }
  } catch (err) {
    console.error('Rate limiter error:', err);
    if (!res.headersSent) {
      next();
    }
  }
};
