require('dotenv').config();
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { loadConfig } = require('./config/loader');
const { loadPlugins } = require('./core/pluginLoader');
const { runPlugins } = require('./core/pluginRunner');
const metricsStore = require('./metrics/store');
const { v4: uuidv4 } = require('uuid');
const { getNextUpstream, incrementConnections, decrementConnections } = require('./core/loadBalancer');

const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3000;

// Load configuration
const config = loadConfig();

if (!config.routes || !Array.isArray(config.routes)) {
  throw new Error("Invalid config: routes missing or not an array");
}

app.use((req, res, next) => {
  req.headers['x-request-id'] = req.headers['x-request-id'] || uuidv4();
  res.set('X-Request-ID', req.headers['x-request-id']);
  metricsStore.incrementRequest();
  console.log(`[${req.headers['x-request-id']}] ${req.method} ${req.url}`);
  next();
});

app.get('/', (req, res) => {
  res.send('API Gateway running');
});

app.get('/gateway/metrics', (req, res) => {
  res.json(metricsStore.getMetrics());
});

// Setup routes
config.routes.forEach(route => {
  const plugins = loadPlugins(route.plugins || []);

  app.use(route.path, async (req, res, next) => {
    const upstream = getNextUpstream(route);
    req.upstreamTarget = upstream;
    incrementConnections(upstream);

    res.on('finish', () => {
      decrementConnections(upstream);
    });

    const proxy = createProxyMiddleware({
      target: upstream,
      changeOrigin: true,
      pathRewrite: (path, req) => req.originalUrl,
      onError: (err, req, res) => {
        if (!res.headersSent) {
          res.status(500).json({ error: 'Upstream error', upstream });
        }
      }
    });

    try {
      await runPlugins(plugins, req, res, async () => {
        proxy(req, res, next);
      });
    } catch (err) {
      console.error('Plugin error:', err.message);
      if (!res.headersSent) {
        return res.status(500).json({ error: 'Internal plugin error' });
      }
    }
  });

  const targets = route.upstreams ? route.upstreams.join(', ') : route.target;
  console.log(`Mapped ${route.path} → [${targets}] strategy: ${route.strategy || 'single'} with plugins: ${(route.plugins || []).map(p => p.name || p).join(', ')}`);
});

app.listen(PORT, () => {
  console.log(`API Gateway is running on port ${PORT}`);
});

require('./admin');
