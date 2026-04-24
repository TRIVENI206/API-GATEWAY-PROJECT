let metrics = {
  total_requests: 0,
  cache_hits: 0,
  rate_limited: 0,
  auth_failures: 0,
  total_response_time: 0,
  request_count_for_avg: 0,
  circuit_open_rejections: 0,
  upstream_connections: {}
};

module.exports = {
  incrementRequest: () => {
    metrics.total_requests++;
  },
  incrementCacheHit: () => {
    metrics.cache_hits++;
  },
  incrementRateLimited: () => {
    metrics.rate_limited++;
  },
  incrementAuthFailure: () => {
    metrics.auth_failures++;
  },
  incrementCircuitOpen: () => {
    metrics.circuit_open_rejections++;
  },
  setUpstreamConnections: (upstream, count) => {
    metrics.upstream_connections[upstream] = count;
  },
  addResponseTime: (ms) => {
    metrics.total_response_time += ms;
    metrics.request_count_for_avg++;
  },
  getMetrics: () => {
    const avg_response_time_ms = metrics.request_count_for_avg > 0
      ? Math.round(metrics.total_response_time / metrics.request_count_for_avg)
      : 0;

    return {
      total_requests: metrics.total_requests,
      cache_hits: metrics.cache_hits,
      rate_limited: metrics.rate_limited,
      auth_failures: metrics.auth_failures,
      circuit_open_rejections: metrics.circuit_open_rejections,
      upstream_connections: metrics.upstream_connections,
      avg_response_time_ms
    };
  }
};
