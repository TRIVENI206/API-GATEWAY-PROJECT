# api-gateway

A lightweight, production-inspired API Gateway built from scratch in Node.js with a plugin architecture, load balancing, circuit breaking, and a real-time admin API.

## SECTION 1 — Project Overview

An API gateway acts as a single entry point for all client requests in a microservices architecture, handling cross-cutting concerns like security and monitoring before routing traffic to internal services. This project implements these core gateway capabilities from scratch in Node.js, intentionally avoiding managed solutions like Kong or AWS API Gateway to demonstrate the underlying mechanics. The gateway is entirely driven by a YAML configuration file and features a flexible plugin architecture that supports drop-in middleware for various processing stages.

## SECTION 2 — Architecture Diagram

```text
                                 +-----------------------+
                                 |       Admin API       | (Port 9000)
                                 +-----------+-----------+
                                             | (Shared State)
                                             v
+----------+      +-------------------------------------------------------+
|  Client  +------>                     API Gateway                       | (Port 3000)
+----------+      +--------------------------+----------------------------+
                                             |
                                     [ Plugin Chain ]
                                             |
                   Logger -> Circuit Breaker -> Auth -> Rate Limiter -> Cache
                                             |
                                             v
                                  +----------+-----------+      +-----------+
                                  |    Load Balancer     +------>   Redis   |
                                  +----------+-----------+      +-----------+
                                             |
                    +------------------------+------------------------+
                    |                                                 |
            +-------v-------+                                 +-------v-------+
            |  Upstream A   |                                 |  Upstream B   |
            | (mock-users)  |                                 | (mock-prod)   |
            +---------------+                                 +---------------+
```

## SECTION 3 — Features

*   **Plugin Architecture**: Implements a middleware-like execution chain for modular request processing and clean separation of concerns.
*   **YAML-driven config**: Centralizes all routing rules, upstream definitions, and plugin settings in a single readable configuration file.
*   **Load Balancing**: Distributes traffic across multiple upstreams using built-in `round-robin` and `least-connections` strategies to ensure high availability.
*   **Circuit Breaker**: Protects the system from cascading failures by automatically moving between `CLOSED`, `OPEN`, and `HALF-OPEN` states based on upstream health.
*   **Rate Limiting**: Prevents API abuse using a sliding window algorithm backed by Redis to enforce request quotas per time window.
*   **Response Caching**: Optimizes performance by storing upstream responses in Redis with configurable TTL and `X-Cache` headers.
*   **Auth**: Secures endpoints using dual support for JWT (JSON Web Tokens) and API Key validation.
*   **Request ID Tracing**: Injects a unique UUID into every request and response header to enable end-to-end tracing across services.
*   **Structured JSON Logging**: Provides consistent, machine-readable logs for every request, including method, URL, and response status.
*   **Metrics Endpoint**: Exposes real-time traffic statistics such as total requests, cache hits, and auth failures.
*   **Admin API**: Enables runtime management, allowing operators to toggle plugins or reset circuit breaker states without restarts.
*   **Docker Support**: Includes a multi-service container setup for the gateway, Redis, and mock upstream services for easy local development.

## SECTION 4 — Project Structure

```text
gateway/
├── logs/                      # Directory for persistent access and error logs
│   └── access.log             # Log file containing structured JSON request data
├── examples/                  # Demo resources for testing the gateway
│   └── mock-upstream/         # A simple Express server acting as a backend microservice
│       ├── server.js          # Mock server logic with /users, /products, and /health
│       └── package.json       # Dependencies for the mock upstream service
├── src/                       # Main source code of the API Gateway
│   ├── config/                # Configuration management
│   │   ├── config.yaml        # The primary configuration file defining routes and plugins
│   │   └── loader.js          # Logic to read and parse the YAML configuration
│   ├── core/                  # Core engine components
│   │   ├── pluginLoader.js    # Logic to dynamically load plugin modules
│   │   ├── pluginRunner.js    # Execution engine that pipes requests through the plugin chain
│   │   ├── loadBalancer.js    # Implementation of round-robin and least-connections strategies
│   │   └── redisClient.js     # Shared Redis connection instance for plugins
│   ├── metrics/               # Monitoring and telemetry
│   │   └── store.js           # In-memory storage for real-time gateway metrics
│   ├── plugins/               # Extensible middleware modules
│   │   ├── auth.js            # Plugin for JWT and API Key authentication
│   │   ├── cache.js           # Redis-backed response caching logic
│   │   ├── circuitBreaker.js  # Fault tolerance logic with state management
│   │   ├── logger.js          # Structured logging middleware
│   │   └── rateLimiter.js     # Redis-backed rate limiting implementation
│   ├── admin.js               # Separate server for administrative control and monitoring
│   └── server.js              # Main entry point that boots the Gateway server
├── .dockerignore              # Files to exclude from the Docker build context
├── .env                       # Environment variables for secrets and port settings
├── Dockerfile                 # Instructions to containerize the API Gateway
├── docker-compose.yml         # Orchestration for Gateway, Redis, and Upstreams
└── package.json               # Node.js project manifest and dependencies
```

## SECTION 5 — Getting Started

### 5a — Prerequisites

*   Docker and Docker Compose installed (for containerized setup)
*   **Or:** Node.js 18+ and Redis running locally (for manual setup)

### 5b — Environment Variables

Create a `.env` file in the `gateway/` directory with the following content:

```env
PORT=3000
ADMIN_PORT=9000
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
JWT_SECRET=your_jwt_secret_here
API_KEY=your_api_key_here
```

## SECTION 6 — Running the Project

### 6a — With Docker (recommended):

```bash
docker-compose up --build
```
This command starts the entire stack:
- **Gateway**: `http://localhost:3000`
- **Admin API**: `http://localhost:9000`
- **Redis**: `localhost:6379`
- **Mock User Service**: `localhost:3001`
- **Mock Product Service**: `localhost:3002`

### 6b — Without Docker:

Open four separate terminals and run these commands in order:

1. **Redis**: Ensure Redis is running on `127.0.0.1:6379`.
2. **Mock Upstream 1**: `node examples/mock-upstream/server.js` (starts on port 3001)
3. **Mock Upstream 2**: `$env:PORT=3002; node examples/mock-upstream/server.js` (starts on port 3002)
4. **API Gateway**: `$env:REDIS_HOST='localhost'; node src/server.js` (starts on port 3000)

## SECTION 7 — Testing Each Feature

### 7a — Core Proxying
```bash
curl http://localhost:3000/users -H "x-api-key: your_api_key_here"
```
**Expected Response:** A JSON object containing user data from one of the mock upstream services.

### 7b — Auth — valid API key, invalid key, valid JWT

**Valid API Key:**
```bash
curl http://localhost:3000/users -H "x-api-key: your_api_key_here"
```
**Invalid API Key (Expect 401):**
```bash
curl http://localhost:3000/users -H "x-api-key: wrong_key"
```
**Valid JWT:**
```bash
curl http://localhost:3000/users -H "Authorization: Bearer <your_jwt_token>"
```

### 7c — Rate Limiting — hit the limit
```bash
for i in {1..12}; do curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/users -H "x-api-key: your_api_key_here"; done
```
**Expected Response:** You will see multiple `200` responses followed by `429` (Too Many Requests) once the limit is exceeded.

### 7d — Cache — X-Cache HIT and MISS
```bash
# First request (MISS)
curl -v http://localhost:3000/users -H "x-api-key: your_api_key_here" 2>&1 | grep X-Cache
# Second request (HIT)
curl -v http://localhost:3000/users -H "x-api-key: your_api_key_here" 2>&1 | grep X-Cache
```
**Expected Response:** The first request shows `X-Cache: MISS`, and the second shows `X-Cache: HIT`.

### 7e — Circuit Breaker — trip it and check state
```bash
# Call error endpoint 3+ times
for i in {1..4}; do curl http://localhost:3000/users/error -H "x-api-key: your_api_key_here"; done

# Check circuit state
curl http://localhost:9000/admin/circuit-state

# Manually reset
curl -X POST http://localhost:9000/admin/circuit-state/http%3A%2F%2Flocalhost%3A3001/reset
```
**Expected Response:** The state will transition to `OPEN` after 3 failures, and then back to `CLOSED` after the manual reset.

### 7f — Load Balancing — watch round-robin
```bash
curl http://localhost:3000/users -H "x-api-key: your_api_key_here"
curl http://localhost:3000/users -H "x-api-key: your_api_key_here"
```
**Expected Response:** The `port` field in the JSON response will alternate between `3001` and `3002`.

### 7g — Metrics
```bash
curl http://localhost:9000/admin/metrics
```
**Expected Response:**
```json
{
  "total_requests": 15,
  "cache_hits": 2,
  "rate_limited": 1,
  "auth_failures": 1,
  "circuit_open_rejections": 0,
  "avg_response_time_ms": 12
}
```

### 7h — Admin API
```bash
# View all routes
curl http://localhost:9000/admin/routes

# View metrics
curl http://localhost:9000/admin/metrics

# Check circuit breaker state
curl http://localhost:9000/admin/circuit-state

# Toggle a plugin (e.g., disable auth)
curl -X POST http://localhost:9000/admin/plugins/auth/toggle

# Check plugin status
curl http://localhost:9000/admin/plugins/status
```

## SECTION 8 — Plugin System

The API Gateway uses a flexible plugin system where each plugin is a standard JavaScript file exporting a single async function with the signature `(req, res, next, config)`. Plugins are loaded dynamically at startup based on the `config.yaml` file. Each route can have its own chain of plugins with specific configurations passed directly to the function. Notably, plugins can be enabled or disabled at runtime via the Admin API, allowing for instant configuration changes without service interruption.

**Minimal Custom Plugin Example:**
```javascript
// plugins/myPlugin.js
module.exports = async (req, res, next, config) => {
  console.log('Custom plugin ran with config:', config);
  await next(); // Pass control to the next plugin or proxy
};
```

**Registering in `config.yaml`:**
```yaml
- name: myPlugin
  config:
    someOption: value
```

## SECTION 9 — Tech Stack

| Technology | Purpose |
| :--- | :--- |
| **Node.js** | Core runtime environment |
| **Express** | Web framework for the Gateway and Admin API |
| **http-proxy-middleware** | Reverse proxy logic for upstream forwarding |
| **ioredis** | High-performance Redis client for caching and rate limiting |
| **jsonwebtoken** | JWT creation and verification for auth |
| **js-yaml** | Parsing YAML configuration files |
| **uuid** | Generating unique Request IDs |
| **Redis** | Distributed store for session-less state (Rate limiting, Cache) |
| **Docker** | Containerization of the service |
| **Docker Compose** | Multi-container orchestration for local development |

## SECTION 10 — Future Improvements

*   **Persistent metrics**: Integrate Prometheus for data scraping and Grafana for visual dashboards.
*   **Plugin hot-reload**: Watch for changes in the `plugins/` directory and reload them without a full restart.
*   **mTLS support**: Implement mutual TLS between the gateway and upstream services for enhanced internal security.
*   **WebSocket proxying**: Add support for proxying persistent WebSocket connections.
*   **Admin API authentication**: Secure the admin endpoints with dedicated credentials or RBAC.
*   **Kubernetes manifests**: Provide Helm charts or K8s manifests for cloud-native deployment.
