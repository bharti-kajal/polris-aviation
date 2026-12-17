"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../src/app");

async function withTestServer(app, fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const { port } = server.address();
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe("Express app server setup", () => {
  it("GET /health returns 200 when MySQL is connected", async () => {
    const app = createApp({ checkDb: async () => true });

    await withTestServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/health`);
      const body = await res.json();

      assert.equal(res.status, 200);
      assert.deepEqual(body, { status: "ok", db: "connected" });
    });
  });

  it("GET /health returns 503 when MySQL is disconnected", async () => {
    const app = createApp({
      checkDb: async () => {
        throw new Error("ECONNREFUSED");
      },
    });

    await withTestServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/health`);
      const body = await res.json();

      assert.equal(res.status, 503);
      assert.equal(body.status, "degraded");
      assert.equal(body.db, "disconnected");
      assert.equal(body.error, "ECONNREFUSED");
    });
  });
});
