"use strict";

const { getPool } = require("./pool");

/**
 * Create a MySQL repository bound to a connection pool provider.
 * @param {() => import("mysql2/promise").Pool} [poolProvider]
 */
function createRepository(poolProvider = getPool) {
  /**
   * Persist a full planning run (legs, proposals, updates, and generated plans)
   * inside a single transaction.
   *
   * @param {{ legs?: Array<object>, proposals?: Record<string, string[]>, updates?: Array<object> }} input
   * @param {Array<{ snapshot: string, selected: string[], uncovered: string[], status: string }>} plans
   * @returns {Promise<{ runId: number }>}
   */
  async function savePlanningRun(input, plans) {
    const pool = poolProvider();
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      const [runResult] = await conn.query("INSERT INTO planning_runs () VALUES ()");
      const runId = runResult.insertId;

      for (const leg of input.legs ?? []) {
        await conn.query(
          "INSERT INTO run_legs (run_id, leg_id, origin, destination, depart_min, arrive_min) VALUES (?, ?, ?, ?, ?, ?)",
          [runId, leg.id, leg.origin, leg.destination, leg.depart, leg.arrive]
        );
      }

      for (const [dutyId, legIds] of Object.entries(input.proposals ?? {})) {
        await conn.query(
          "INSERT INTO run_proposals (run_id, duty_id, leg_ids) VALUES (?, ?, ?)",
          [runId, dutyId, JSON.stringify(legIds)]
        );
      }

      const updates = input.updates ?? [];
      for (let idx = 0; idx < updates.length; idx++) {
        const u = updates[idx];
        await conn.query(
          "INSERT INTO run_updates (run_id, seq_order, snapshot_name, leg_id, depart_min, arrive_min) VALUES (?, ?, ?, ?, ?, ?)",
          [runId, idx + 1, u.name, u.leg, u.depart, u.arrive]
        );
      }

      for (let idx = 0; idx < plans.length; idx++) {
        const p = plans[idx];
        await conn.query(
          "INSERT INTO run_plans (run_id, seq_order, snapshot_name, selected, uncovered, status) VALUES (?, ?, ?, ?, ?, ?)",
          [runId, idx, p.snapshot, JSON.stringify(p.selected), JSON.stringify(p.uncovered), p.status]
        );
      }

      await conn.commit();
      return { runId };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  /**
   * Load a stored planning run and its plans by run ID.
   *
   * @param {number} runId
   * @returns {Promise<{ runId: number, createdAt: Date, plans: Array<object> } | null>}
   */
  async function getPlanningRun(runId) {
    const pool = poolProvider();
    const [runs] = await pool.query("SELECT id, created_at FROM planning_runs WHERE id = ?", [runId]);
    if (runs.length === 0) {
      return null;
    }

    const [planRows] = await pool.query(
      "SELECT snapshot_name, selected, uncovered, status FROM run_plans WHERE run_id = ? ORDER BY seq_order ASC",
      [runId]
    );

    const plans = planRows.map((row) => ({
      snapshot: row.snapshot_name,
      selected: typeof row.selected === "string" ? JSON.parse(row.selected) : row.selected,
      uncovered: typeof row.uncovered === "string" ? JSON.parse(row.uncovered) : row.uncovered,
      status: row.status,
    }));

    return {
      runId: runs[0].id,
      createdAt: runs[0].created_at,
      plans,
    };
  }

  return {
    savePlanningRun,
    getPlanningRun,
  };
}

module.exports = { createRepository };
