const express = require('express');
const app = express();
const port = process.env.PORT || 3001;

app.use((req, res, next) => {
  console.log(`[mock-upstream] ${req.method} ${req.path} on port ${port}`);
  next();
});

app.get('/users', (req, res) => {
  res.json({
    service: "mock-users",
    port: port,
    users: [{ id: 1, name: "Alice" }, { id: 2, name: "Bob" }]
  });
});

app.get('/products', (req, res) => {
  res.json({
    service: "mock-products",
    port: port,
    products: [{ id: 1, name: "Widget" }, { id: 2, name: "Gadget" }]
  });
});

app.get('/health', (req, res) => {
  res.json({ status: "ok", port: parseInt(port) });
});

app.get('/slow', (req, res) => {
  setTimeout(() => {
    res.json({ status: "slow response", port: parseInt(port) });
  }, 3000);
});

app.get('/error', (req, res) => {
  res.status(500).json({ error: "Intentional error" });
});

app.listen(port, () => {
  console.log(`Mock upstream running on port ${port}`);
});
