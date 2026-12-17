"use strict";

const mysql = require("mysql2/promise");
const config = require("../config/env");

let pool;

/**
 * Lazily create and return the shared MySQL connection pool.
 * @returns {import("mysql2/promise").Pool}
 */
function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      password: config.db.password,
      database: config.db.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

/**
 * Verify MySQL connectivity with a lightweight query.
 * @returns {Promise<boolean>}
 */
async function checkDbConnection() {
  const activePool = getPool();
  await activePool.query("SELECT 1");
  return true;
}

/**
 * Close the shared MySQL connection pool if initialized.
 * @returns {Promise<void>}
 */
async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = {
  getPool,
  checkDbConnection,
  closePool,
};
