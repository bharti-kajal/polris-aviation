"use strict";

const express = require("express");
const { checkDbConnection } = require("./db/pool");
const { createRepository } = require("./db/repository");
const { createPlansRouter } = require("./routes/plans");

/**
 * Create the Express application instance.
 * Accepts optional dependencies for testability.
 *
 * @param {{ checkDb?: () => Promise<boolean>, repo?: object }} [deps]
 * @returns {import("express").Express}
 */
function createApp({ checkDb = checkDbConnection, repo = createRepository() } = {}) {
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

  app.use("/plans", createPlansRouter(repo));

  return app;
}

module.exports = { createApp };
