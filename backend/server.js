
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// PostgreSQL connection pool
const pool = new Pool({
  host: process.env.DB_HOST || "postgres.database.svc.cluster.local",
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || "appuser",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "appdb",
  max: 10,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
});

let dbInitialized = false;

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});

// Initialize database with automatic retry
async function initializeDatabase() {
  while (!dbInitialized) {
    try {
      console.log("Connecting to PostgreSQL...");

      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          email VARCHAR(150) UNIQUE NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      dbInitialized = true;
      console.log("Database initialized successfully.");
    } catch (error) {
      console.error("Database initialization failed:", error.message);
      console.log("Retrying database connection in 10 seconds...");
      await new Promise(resolve => setTimeout(resolve, 10000));
    }
  }
}

// Liveness probe: checks whether application is running
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "backend"
  });
});

// Readiness probe: checks PostgreSQL connectivity
app.get("/ready", async (req, res) => {
  try {
    if (!dbInitialized) {
      return res.status(503).json({
        status: "not ready",
        database: "initializing"
      });
    }

    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ready",
      database: "connected"
    });
  } catch (error) {
    console.error("Readiness check failed:", error.message);

    res.status(503).json({
      status: "not ready",
      database: "disconnected"
    });
  }
});

// Get all users
app.get("/api/users", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM users ORDER BY id DESC"
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Get users failed:", error.message);
    res.status(500).json({ error: "Unable to fetch users" });
  }
});

// Create user
app.post("/api/users", async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        error: "Name and email are required"
      });
    }

    const result = await pool.query(
      "INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *",
      [name, email]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Create user failed:", error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        error: "Email already exists"
      });
    }

    res.status(500).json({ error: "Unable to create user" });
  }
});

// Start server and initialize database in background
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend running on port ${PORT}`);
  initializeDatabase();
});

// Graceful shutdown
async function shutdown() {
  console.log("Shutting down backend...");
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
