"use strict";

const config = require("./config/env");
const { createApp } = require("./app");
const { checkDbConnection, closePool } = require("./db/pool");

async function startServer() {
  const app = createApp();

  try {
    await checkDbConnection();
    console.log(`MySQL connected (${config.db.host}:${config.db.port}/${config.db.database})`);
  } catch (err) {
    console.warn(`MySQL not reachable yet: ${err.message}`);
  }

  const server = app.listen(config.port, () => {
    console.log(`Server listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
