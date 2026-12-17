"use strict";

const { checkDutyLegality, toTimetableMap } = require("./duty");
const { MAX_CREWS } = require("./selector");

/**
 * Separately callable validator that checks a proposed plan against its current timetable.
 * Checks feasibility and reporting only; a legal plan passes even if a better one exists.
 *
 * @param {object} plan
 * @param {{ legs: Array<object>|Map<string, object>|object, proposals?: Record<string, string[]>, expectedSnapshot?: string }} context
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validatePlan(plan, { legs, proposals = {}, expectedSnapshot } = {}) {
  const errors = [];

  if (!plan || typeof plan !== "object" || Array.isArray(plan)) {
    return { valid: false, errors: ["Plan must be a non-null object."] };
  }

  // 1. Snapshot label
  if (typeof plan.snapshot !== "string" || plan.snapshot.trim().length === 0) {
    errors.push("Invalid or missing snapshot label.");
  } else if (expectedSnapshot !== undefined && plan.snapshot !== expectedSnapshot) {
    errors.push(`Expected snapshot "${expectedSnapshot}", got "${plan.snapshot}".`);
  }

  const timetable = toTimetableMap(legs);

  // 2. Duty IDs, 3. Crew limit, 4. Duty legality, 5. Overlaps
  if (!Array.isArray(plan.selected)) {
    errors.push("`selected` must be an array of duty IDs.");
  } else {
    if (plan.selected.length > MAX_CREWS) {
      errors.push(`Crew limit exceeded: selected ${plan.selected.length} duties (max ${MAX_CREWS}).`);
    }

    const seenDutyIds = new Set();
    const coveredLegs = new Set();

    for (const dutyId of plan.selected) {
      if (typeof dutyId !== "string" || !Object.hasOwn(proposals, dutyId)) {
        errors.push(`Unknown duty ID "${String(dutyId)}" in selected.`);
        continue;
      }

      if (seenDutyIds.has(dutyId)) {
        errors.push(`Duplicate duty ID "${dutyId}" in selected.`);
        continue;
      }
      seenDutyIds.add(dutyId);

      const legIds = proposals[dutyId];
      const legality = checkDutyLegality(legIds, timetable);
      if (!legality.legal) {
        errors.push(`Duty "${dutyId}" is illegal: ${legality.reason}`);
      }

      if (Array.isArray(legIds)) {
        for (const legId of legIds) {
          if (coveredLegs.has(legId)) {
            errors.push(`Leg "${legId}" is covered by multiple selected duties.`);
          } else {
            coveredLegs.add(legId);
          }
        }
      }
    }

    // 6. Uncovered list
    if (!Array.isArray(plan.uncovered)) {
      errors.push("`uncovered` must be an array of leg IDs.");
    } else {
      const seenUncovered = new Set();

      for (const legId of plan.uncovered) {
        if (typeof legId !== "string" || !timetable.has(legId)) {
          errors.push(`Unknown leg ID "${String(legId)}" in uncovered.`);
          continue;
        }
        if (seenUncovered.has(legId)) {
          errors.push(`Duplicate leg ID "${legId}" in uncovered.`);
          continue;
        }
        seenUncovered.add(legId);

        if (coveredLegs.has(legId)) {
          errors.push(`Covered leg "${legId}" must not appear in uncovered.`);
        }
      }

      for (const legId of timetable.keys()) {
        if (!coveredLegs.has(legId) && !seenUncovered.has(legId)) {
          errors.push(`Omitted leg "${legId}" is missing from uncovered.`);
        }
      }

      // 7. Status
      const expectedStatus =
        coveredLegs.size === timetable.size && seenUncovered.size === 0 ? "COMPLETE" : "PARTIAL";
      if (plan.status !== expectedStatus) {
        errors.push(`Expected status "${expectedStatus}", got "${String(plan.status)}".`);
      }
    }
  }

  if (!Array.isArray(plan.selected) || !Array.isArray(plan.uncovered)) {
    if (plan.status !== "COMPLETE" && plan.status !== "PARTIAL") {
      errors.push(`Invalid status "${String(plan.status)}".`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

module.exports = { validatePlan };
