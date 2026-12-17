"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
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

describe("Plans HTTP API", () => {
  const examplePath = path.join(__dirname, "..", "examples", "input.json");
  const exampleInput = JSON.parse(fs.readFileSync(examplePath, "utf8"));

  it("POST /plans/run computes plans and persists via repository", async () => {
    const stored = new Map();
    const mockRepo = {
      async savePlanningRun(_input, plans) {
        const runId = stored.size + 1;
        stored.set(runId, { runId, plans });
        return { runId };
      },
      async getPlanningRun(runId) {
        return stored.get(runId) ?? null;
      },
    };

    const app = createApp({ checkDb: async () => true, repo: mockRepo });

    await withTestServer(app, async (baseUrl) => {
      const runRes = await fetch(`${baseUrl}/plans/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(exampleInput),
      });
      const runBody = await runRes.json();

      assert.equal(runRes.status, 200);
      assert.equal(runBody.runId, 1);
      assert.equal(runBody.persisted, true);
      assert.equal(runBody.plans.length, 2);
      assert.equal(runBody.plans[0].status, "COMPLETE");
      assert.equal(runBody.plans[1].status, "PARTIAL");

      const getRes = await fetch(`${baseUrl}/plans/1`);
      const getBody = await getRes.json();
      assert.equal(getRes.status, 200);
      assert.equal(getBody.runId, 1);
      assert.equal(getBody.plans.length, 2);

      const missingRes = await fetch(`${baseUrl}/plans/999`);
      assert.equal(missingRes.status, 404);
    });
  });

  it("POST /plans/run still returns computed plans when DB is unavailable", async () => {
    const failingRepo = {
      async savePlanningRun() {
        throw new Error("ECONNREFUSED");
      },
      async getPlanningRun() {
        throw new Error("ECONNREFUSED");
      },
    };

    const app = createApp({ checkDb: async () => false, repo: failingRepo });

    await withTestServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/plans/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(exampleInput),
      });
      const body = await res.json();

      assert.equal(res.status, 200);
      assert.equal(body.persisted, false);
      assert.equal(body.runId, null);
      assert.equal(body.plans.length, 2);
    });
  });

  it("POST /plans/validate validates supplied plans", async () => {
    const app = createApp({ checkDb: async () => true, repo: {} });

    await withTestServer(app, async (baseUrl) => {
      const validRes = await fetch(`${baseUrl}/plans/validate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          plan: { snapshot: "base", selected: ["P1", "P4"], uncovered: [], status: "COMPLETE" },
          legs: exampleInput.legs,
          proposals: exampleInput.proposals,
          expectedSnapshot: "base",
        }),
      });
      assert.equal(validRes.status, 200);
      assert.equal((await validRes.json()).valid, true);

      const invalidRes = await fetch(`${baseUrl}/plans/validate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          plan: { snapshot: "base", selected: ["P1", "P2"], uncovered: [], status: "COMPLETE" },
          legs: exampleInput.legs,
          proposals: exampleInput.proposals,
          expectedSnapshot: "base",
        }),
      });
      assert.equal(invalidRes.status, 400);
      assert.equal((await invalidRes.json()).valid, false);
    });
  });
});

describe("CLI runner", () => {
  it("runs on examples/input.json and outputs the worked example JSON", () => {
    const cliPath = path.join(__dirname, "..", "src", "cli.js");
    const examplePath = path.join(__dirname, "..", "examples", "input.json");
    const stdout = execFileSync(process.execPath, [cliPath, examplePath], { encoding: "utf8" });
    const parsed = JSON.parse(stdout);

    assert.equal(parsed.plans.length, 2);
    assert.equal(parsed.plans[0].snapshot, "base");
    assert.deepEqual(parsed.plans[0].selected.slice().sort(), ["P1", "P4"]);
    assert.equal(parsed.plans[0].status, "COMPLETE");

    assert.equal(parsed.plans[1].snapshot, "delay-L3");
    assert.equal(parsed.plans[1].status, "PARTIAL");
  });
});
