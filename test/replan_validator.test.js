"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { planSchedule, validatePlan } = require("../src/planner");

describe("Replanning with cumulative updates (Section 1c)", () => {
  it("matches the assignment worked example (base COMPLETE -> delay-L3 PARTIAL)", () => {
    const input = {
      legs: [
        { id: "L1", origin: "A", destination: "B", depart: 0, arrive: 20 },
        { id: "L2", origin: "B", destination: "C", depart: 35, arrive: 55 },
        { id: "L3", origin: "C", destination: "D", depart: 70, arrive: 90 },
        { id: "L4", origin: "X", destination: "Y", depart: 8, arrive: 30 },
        { id: "L5", origin: "Y", destination: "Z", depart: 45, arrive: 65 },
      ],
      proposals: {
        P1: ["L1", "L2", "L3"],
        P2: ["L1", "L2"],
        P3: ["L2", "L3"],
        P4: ["L4", "L5"],
      },
      updates: [{ name: "delay-L3", leg: "L3", depart: 70, arrive: 95 }],
    };

    const { plans } = planSchedule(input);
    assert.equal(plans.length, 2);

    assert.equal(plans[0].snapshot, "base");
    assert.deepEqual(plans[0].selected.slice().sort(), ["P1", "P4"]);
    assert.deepEqual(plans[0].uncovered, []);
    assert.equal(plans[0].status, "COMPLETE");

    assert.equal(plans[1].snapshot, "delay-L3");
    assert.equal(plans[1].selected.length, 2);
    assert.ok(plans[1].selected.includes("P4"));
    assert.ok(plans[1].selected.includes("P2") || plans[1].selected.includes("P3"));
    assert.deepEqual(plans[1].uncovered, plans[1].selected.includes("P2") ? ["L3"] : ["L1"]);
    assert.equal(plans[1].status, "PARTIAL");
  });

  it("accumulates timetable updates across multiple snapshots when a plan becomes invalid", () => {
    const input = {
      legs: [
        { id: "L1", origin: "A", destination: "B", depart: 0, arrive: 20 },
        { id: "L2", origin: "B", destination: "C", depart: 35, arrive: 55 },
        { id: "L3", origin: "X", destination: "Y", depart: 100, arrive: 130 },
        { id: "L4", origin: "Y", destination: "Z", depart: 150, arrive: 180 },
      ],
      proposals: {
        P1: ["L1", "L2"],
        P1_L1: ["L1"],
        P2: ["L3", "L4"],
        P2_L4: ["L4"],
      },
      updates: [
        { name: "delay-L1", leg: "L1", depart: 0, arrive: 25 }, // breaks P1 (10-min conn)
        { name: "delay-L3", leg: "L3", depart: 100, arrive: 195 }, // breaks P2 too; L1 stays delayed
      ],
    };

    const { plans } = planSchedule(input);
    assert.equal(plans.length, 3);

    assert.deepEqual(plans[0].selected.slice().sort(), ["P1", "P2"]);
    assert.equal(plans[0].status, "COMPLETE");

    assert.deepEqual(plans[1].selected.slice().sort(), ["P1_L1", "P2"]);
    assert.deepEqual(plans[1].uncovered, ["L2"]);
    assert.equal(plans[1].status, "PARTIAL");

    assert.deepEqual(plans[2].selected.slice().sort(), ["P1_L1", "P2_L4"]);
    assert.deepEqual(plans[2].uncovered.slice().sort(), ["L2", "L3"]);
    assert.equal(plans[2].status, "PARTIAL");
  });
});

describe("Separately callable validator (Section 1d)", () => {
  const legs = [
    { id: "L1", origin: "A", destination: "B", depart: 0, arrive: 20 },
    { id: "L2", origin: "B", destination: "C", depart: 35, arrive: 55 },
    { id: "L3", origin: "C", destination: "D", depart: 70, arrive: 90 },
    { id: "L4", origin: "X", destination: "Y", depart: 100, arrive: 120 },
  ];
  const proposals = {
    P_FULL: ["L1", "L2", "L3"],
    P_SHORT: ["L1", "L2"],
    P_OVERLAP: ["L2", "L3"],
    P_FOUR: ["L4"],
  };

  it("accepts a legal plan even when a better plan exists", () => {
    const suboptimal = {
      snapshot: "base",
      selected: ["P_SHORT"],
      uncovered: ["L3", "L4"],
      status: "PARTIAL",
    };
    const res = validatePlan(suboptimal, { legs, proposals, expectedSnapshot: "base" });
    assert.equal(res.valid, true);
    assert.deepEqual(res.errors, []);
  });

  it("rejects bad snapshot, unknown/duplicate duty IDs, crew limit, overlaps, illegal duty, bad uncovered, and bad status", () => {
    // Bad snapshot label
    assert.equal(
      validatePlan(
        { snapshot: "other", selected: ["P_FULL", "P_FOUR"], uncovered: [], status: "COMPLETE" },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );

    // Unknown duty ID
    assert.equal(
      validatePlan(
        { snapshot: "base", selected: ["UNKNOWN"], uncovered: ["L1", "L2", "L3", "L4"], status: "PARTIAL" },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );

    // Duplicate duty ID
    assert.equal(
      validatePlan(
        { snapshot: "base", selected: ["P_FOUR", "P_FOUR"], uncovered: ["L1", "L2", "L3"], status: "PARTIAL" },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );

    // Crew limit > 2
    assert.equal(
      validatePlan(
        {
          snapshot: "base",
          selected: ["P_SHORT", "P_FOUR", "P_OVERLAP"],
          uncovered: [],
          status: "COMPLETE",
        },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );

    // Overlapping legs across duties
    assert.equal(
      validatePlan(
        { snapshot: "base", selected: ["P_SHORT", "P_OVERLAP"], uncovered: ["L4"], status: "PARTIAL" },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );

    // Illegal duty under current timetable
    const delayedLegs = legs.map((l) => (l.id === "L3" ? { ...l, arrive: 95 } : l));
    assert.equal(
      validatePlan(
        { snapshot: "delay-L3", selected: ["P_FULL", "P_FOUR"], uncovered: [], status: "COMPLETE" },
        { legs: delayedLegs, proposals, expectedSnapshot: "delay-L3" }
      ).valid,
      false
    );

    // Bad uncovered list (missing L4, duplicate L3, covered leg in uncovered)
    assert.equal(
      validatePlan(
        { snapshot: "base", selected: ["P_SHORT"], uncovered: ["L3"], status: "PARTIAL" },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );
    assert.equal(
      validatePlan(
        { snapshot: "base", selected: ["P_SHORT"], uncovered: ["L3", "L3", "L4"], status: "PARTIAL" },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );
    assert.equal(
      validatePlan(
        { snapshot: "base", selected: ["P_SHORT"], uncovered: ["L1", "L3", "L4"], status: "PARTIAL" },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );

    // Wrong status
    assert.equal(
      validatePlan(
        { snapshot: "base", selected: ["P_SHORT"], uncovered: ["L3", "L4"], status: "COMPLETE" },
        { legs, proposals, expectedSnapshot: "base" }
      ).valid,
      false
    );
  });
});
