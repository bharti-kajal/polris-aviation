"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { selectBestPlan } = require("../src/planner/selector");

describe("Optimal plan selection & tie-breakers (Section 1b)", () => {
  it("avoids greedy trap where choosing the longest duty first loses coverage", () => {
    // D_LONG covers 3 legs and overlaps both D_LEFT and D_RIGHT.
    // Optimal choice is D_LEFT + D_RIGHT covering 4 legs.
    const legs = [
      { id: "L1", origin: "A", destination: "B", depart: 0, arrive: 15 },
      { id: "L2", origin: "B", destination: "C", depart: 30, arrive: 45 },
      { id: "L3", origin: "C", destination: "D", depart: 60, arrive: 75 },
      { id: "L4", origin: "B", destination: "E", depart: 30, arrive: 45 },
      { id: "L5", origin: "D", destination: "F", depart: 90, arrive: 105 },
    ];
    const proposals = {
      D_LONG: ["L1", "L2", "L3"],
      D_LEFT: ["L1", "L4"],
      D_RIGHT: ["L3", "L5"],
    };

    const plan = selectBestPlan("base", legs, proposals);
    assert.deepEqual(plan.selected.slice().sort(), ["D_LEFT", "D_RIGHT"]);
    assert.deepEqual(plan.uncovered, ["L2"]);
    assert.equal(plan.status, "PARTIAL");
  });

  it("uses fewer crews when leg coverage is tied", () => {
    const legs = [
      { id: "L1", origin: "A", destination: "B", depart: 0, arrive: 20 },
      { id: "L2", origin: "B", destination: "C", depart: 40, arrive: 60 },
    ];
    const proposals = {
      SINGLE_1: ["L1"],
      SINGLE_2: ["L2"],
      COMBINED: ["L1", "L2"],
    };

    const plan = selectBestPlan("base", legs, proposals);
    assert.deepEqual(plan.selected, ["COMBINED"]);
    assert.deepEqual(plan.uncovered, []);
    assert.equal(plan.status, "COMPLETE");
  });

  it("uses least total waiting time when coverage and crew count are tied", () => {
    const legs = [
      { id: "L1", origin: "A", destination: "B", depart: 0, arrive: 20 },
      { id: "L2", origin: "B", destination: "C", depart: 35, arrive: 50 }, // 15 min wait
      { id: "L3", origin: "B", destination: "D", depart: 55, arrive: 70 }, // 35 min wait
    ];
    const proposals = {
      TIGHT: ["L1", "L2"],
      LOOSE: ["L1", "L3"],
    };

    const plan = selectBestPlan("base", legs, proposals);
    assert.deepEqual(plan.selected, ["TIGHT"]);
    assert.deepEqual(plan.uncovered, ["L3"]);
    assert.equal(plan.status, "PARTIAL");
  });

  it("handles empty timetable and empty proposals", () => {
    assert.deepEqual(selectBestPlan("base", [], {}), {
      snapshot: "base",
      selected: [],
      uncovered: [],
      status: "COMPLETE",
    });

    assert.deepEqual(
      selectBestPlan("base", [{ id: "L1", origin: "A", destination: "B", depart: 0, arrive: 20 }], {}),
      {
        snapshot: "base",
        selected: [],
        uncovered: ["L1"],
        status: "PARTIAL",
      }
    );
  });
});
