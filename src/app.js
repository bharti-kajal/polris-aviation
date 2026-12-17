"use strict";

const express = require("express");
const { checkDbConnection } = require("./db/pool");

/**
 * Create the Express application instance.
 * Accepts optional dependencies for testability.
 *
 * @param {{ checkDb?: () => Promise<boolean> }} [deps]
 * @returns {import("express").Express}
 */
function createApp({ checkDb = checkDbConnection } = {}) {
  const app = express();
  app.use(express.json());

  app.get("/health", async (_req, res) => {
    try {
      await checkDb();
      res.status(200).json({ status: "ok", db: "connected" });
    } catch (err) {
      res.status(503).json({
        status: "degraded",
        db: "disconnected",
        error: err.message,
      });
    }
  });

  return app;
}

module.exports = { createApp };
