"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { checkDutyLegality } = require("../src/planner/duty");

describe("Duty legality rules (Section 1a)", () => {
  const legs = [
    { id: "L1", origin: "A", destination: "B", depart: 100, arrive: 120 },
    { id: "L2", origin: "B", destination: "C", depart: 135, arrive: 155 }, // 15-min wait
    { id: "L3", origin: "C", destination: "D", depart: 170, arrive: 190 }, // 15-min wait, total span = 90
    { id: "L_SHORT_CONN", origin: "B", destination: "C", depart: 134, arrive: 155 }, // 14-min wait
    { id: "L_OVER_90", origin: "C", destination: "D", depart: 170, arrive: 191 }, // total span = 91
    { id: "L_SINGLE_90", origin: "E", destination: "F", depart: 200, arrive: 290 }, // single leg = 90
    { id: "L_SINGLE_91", origin: "E", destination: "F", depart: 200, arrive: 291 }, // single leg = 91
    { id: "L_BAD_STATION", origin: "Z", destination: "C", depart: 140, arrive: 160 },
    { id: "L4", origin: "D", destination: "E", depart: 205, arrive: 220 },
  ];

  it("accepts exact 15-min connections and exact 90-min total span", () => {
    const threeLeg = checkDutyLegality(["L1", "L2", "L3"], legs);
    assert.equal(threeLeg.legal, true);
    assert.equal(threeLeg.waitTime, 30);
    assert.equal(threeLeg.span, 90);

    const singleLeg = checkDutyLegality(["L_SINGLE_90"], legs);
    assert.equal(singleLeg.legal, true);
    assert.equal(singleLeg.waitTime, 0);
    assert.equal(singleLeg.span, 90);
  });

  it("rejects 14-min connection and 91-min span (multi-leg and single-leg)", () => {
    const shortConn = checkDutyLegality(["L1", "L_SHORT_CONN"], legs);
    assert.equal(shortConn.legal, false);

    const longMulti = checkDutyLegality(["L1", "L2", "L_OVER_90"], legs);
    assert.equal(longMulti.legal, false);

    const longSingle = checkDutyLegality(["L_SINGLE_91"], legs);
    assert.equal(longSingle.legal, false);
  });

  it("rejects station mismatches, invalid leg counts, duplicates, and unknown legs", () => {
    assert.equal(checkDutyLegality(["L1", "L_BAD_STATION"], legs).legal, false);
    assert.equal(checkDutyLegality([], legs).legal, false);
    assert.equal(checkDutyLegality(["L1", "L2", "L3", "L4"], legs).legal, false);
    assert.equal(checkDutyLegality(["L1", "L1"], legs).legal, false);
    assert.equal(checkDutyLegality(["UNKNOWN"], legs).legal, false);
  });
});
