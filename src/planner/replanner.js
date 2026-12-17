"use strict";

const { toTimetableMap } = require("./duty");
const { selectBestPlan } = require("./selector");
const { validatePlan } = require("./validator");

/**
 * Produce the initial "base" plan and replan after each cumulative timetable update.
 * Validates every generated plan with `validatePlan` before returning.
 *
 * @param {{ legs?: Array<object>, proposals?: Record<string, string[]>, updates?: Array<object> }} input
 * @returns {{ plans: Array<{ snapshot: string, selected: string[], uncovered: string[], status: "COMPLETE" | "PARTIAL" }> }}
 */
function planSchedule(input) {
  const legs = input?.legs ?? [];
  const proposals = input?.proposals ?? {};
  const updates = input?.updates ?? [];

  const timetable = toTimetableMap(legs);
  const plans = [];

  const basePlan = selectBestPlan("base", timetable, proposals);
  const baseCheck = validatePlan(basePlan, {
    legs: timetable,
    proposals,
    expectedSnapshot: "base",
  });
  if (!baseCheck.valid) {
    throw new Error(`Validation failed for "base": ${baseCheck.errors.join("; ")}`);
  }
  plans.push(basePlan);

  for (const update of updates) {
    const existing = timetable.get(update.leg);
    if (!existing) {
      throw new Error(`Update "${update.name}" references unknown leg "${update.leg}".`);
    }

    timetable.set(update.leg, {
      ...existing,
      depart: update.depart,
      arrive: update.arrive,
    });

    const updatedPlan = selectBestPlan(update.name, timetable, proposals);
    const check = validatePlan(updatedPlan, {
      legs: timetable,
      proposals,
      expectedSnapshot: update.name,
    });
    if (!check.valid) {
      throw new Error(`Validation failed for "${update.name}": ${check.errors.join("; ")}`);
    }
    plans.push(updatedPlan);
  }

  return { plans };
}

module.exports = { planSchedule };
