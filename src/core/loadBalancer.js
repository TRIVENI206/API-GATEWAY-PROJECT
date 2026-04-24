const metricsStore = require('../metrics/store');

const counters = {};
const activeConnections = {};

function getNextUpstream(route) {
  if (!route.upstreams || route.upstreams.length === 0) {
    return route.target;
  }

  if (route.strategy === 'least-connections') {
    let selected = route.upstreams[0];
    let minConnections = activeConnections[selected] || 0;

    for (const upstream of route.upstreams) {
      const connections = activeConnections[upstream] || 0;
      if (connections < minConnections) {
        minConnections = connections;
        selected = upstream;
      }
    }
    return selected;
  }

  // Default: round-robin
  const path = route.path;
  if (counters[path] === undefined) {
    counters[path] = 0;
  }

  const upstream = route.upstreams[counters[path]];
  counters[path] = (counters[path] + 1) % route.upstreams.length;
  return upstream;
}

function incrementConnections(upstream) {
  activeConnections[upstream] = (activeConnections[upstream] || 0) + 1;
  metricsStore.setUpstreamConnections(upstream, activeConnections[upstream]);
}

function decrementConnections(upstream) {
  if (activeConnections[upstream] !== undefined) {
    activeConnections[upstream] = Math.max(0, activeConnections[upstream] - 1);
    metricsStore.setUpstreamConnections(upstream, activeConnections[upstream]);
  }
}

module.exports = { getNextUpstream, incrementConnections, decrementConnections };
