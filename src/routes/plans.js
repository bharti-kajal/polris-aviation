"use strict";

const express = require("express");
const { planSchedule, validatePlan } = require("../planner");

/**
 * Create router for planning, validation, and persisted run retrieval.
 *
 * @param {{ savePlanningRun: Function, getPlanningRun: Function }} repo
 * @returns {import("express").Router}
 */
function createPlansRouter(repo) {
  const router = express.Router();

  router.post("/run", async (req, res) => {
    const input = req.body;
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return res.status(400).json({ error: "Request body must be a JSON object." });
    }

    let result;
    try {
      result = planSchedule(input);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    try {
      const { runId } = await repo.savePlanningRun(input, result.plans);
      return res.status(200).json({ runId, persisted: true, plans: result.plans });
    } catch (_dbErr) {
      return res.status(200).json({ runId: null, persisted: false, plans: result.plans });
    }
  });

  router.post("/validate", (req, res) => {
    const { plan, legs, proposals, expectedSnapshot } = req.body ?? {};
    const validation = validatePlan(plan, { legs, proposals, expectedSnapshot });
    const statusCode = validation.valid ? 200 : 400;
    return res.status(statusCode).json(validation);
  });

  router.get("/:runId", async (req, res) => {
    const runId = Number(req.params.runId);
    if (!Number.isInteger(runId) || runId <= 0) {
      return res.status(400).json({ error: "runId must be a positive integer." });
    }

    try {
      const run = await repo.getPlanningRun(runId);
      if (!run) {
        return res.status(404).json({ error: `Planning run ${runId} not found.` });
      }
      return res.status(200).json(run);
    } catch (err) {
      return res.status(503).json({ error: `Database unavailable: ${err.message}` });
    }
  });

  return router;
}

module.exports = { createPlansRouter };
