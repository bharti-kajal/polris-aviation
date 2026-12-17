"use strict";

const MIN_CONNECTION_MINUTES = 15;
const MAX_DUTY_SPAN_MINUTES = 90;
const MIN_DUTY_LEGS = 1;
const MAX_DUTY_LEGS = 3;

/**
 * Normalize a legs array, Map, or object into a Map of legId -> leg copy.
 * @param {Array<object>|Map<string, object>|object} legs
 * @returns {Map<string, object>}
 */
function toTimetableMap(legs) {
  if (legs instanceof Map) {
    return new Map(legs);
  }
  const map = new Map();
  if (Array.isArray(legs)) {
    for (const leg of legs) {
      map.set(leg.id, { ...leg });
    }
    return map;
  }
  if (legs && typeof legs === "object") {
    for (const [id, leg] of Object.entries(legs)) {
      map.set(id, { ...leg });
    }
  }
  return map;
}

/**
 * Check whether a proposed duty (1 to 3 ordered leg IDs) is legal against the timetable.
 * Rules (Section 1a):
 *  - 1 to 3 distinct, known legs
 *  - Consecutive legs meet at the same station (prev.destination === next.origin)
 *  - At least 15 minutes between arrival and next departure
 *  - At most 90 minutes from first departure to final arrival (including single-leg duties)
 *
 * @param {string[]} legIds
 * @param {Array<object>|Map<string, object>|object} timetableInput
 * @returns {{ legal: boolean, waitTime: number, span: number, reason?: string }}
 */
function checkDutyLegality(legIds, timetableInput) {
  if (!Array.isArray(legIds)) {
    return { legal: false, waitTime: 0, span: 0, reason: "Duty must be an array of leg IDs." };
  }
  if (legIds.length < MIN_DUTY_LEGS || legIds.length > MAX_DUTY_LEGS) {
    return {
      legal: false,
      waitTime: 0,
      span: 0,
      reason: `Duty must contain ${MIN_DUTY_LEGS} to ${MAX_DUTY_LEGS} legs.`,
    };
  }

  const timetable = toTimetableMap(timetableInput);
  const seenLegs = new Set();
  const resolvedLegs = [];

  for (const legId of legIds) {
    if (seenLegs.has(legId)) {
      return { legal: false, waitTime: 0, span: 0, reason: `Duplicate leg "${legId}" in duty.` };
    }
    const leg = timetable.get(legId);
    if (!leg) {
      return { legal: false, waitTime: 0, span: 0, reason: `Unknown leg "${legId}" in duty.` };
    }
    if (leg.depart >= leg.arrive) {
      return {
        legal: false,
        waitTime: 0,
        span: 0,
        reason: `Leg "${legId}" has departure >= arrival.`,
      };
    }
    seenLegs.add(legId);
    resolvedLegs.push(leg);
  }

  let waitTime = 0;
  for (let i = 0; i < resolvedLegs.length - 1; i++) {
    const prev = resolvedLegs[i];
    const next = resolvedLegs[i + 1];

    if (prev.destination !== next.origin) {
      return {
        legal: false,
        waitTime: 0,
        span: 0,
        reason: `Station mismatch between "${prev.id}" (${prev.destination}) and "${next.id}" (${next.origin}).`,
      };
    }

    const connectionWait = next.depart - prev.arrive;
    if (connectionWait < MIN_CONNECTION_MINUTES) {
      return {
        legal: false,
        waitTime: 0,
        span: 0,
        reason: `Connection from "${prev.id}" to "${next.id}" is ${connectionWait} min (< ${MIN_CONNECTION_MINUTES} min).`,
      };
    }

    waitTime += connectionWait;
  }

  const span = resolvedLegs[resolvedLegs.length - 1].arrive - resolvedLegs[0].depart;
  if (span > MAX_DUTY_SPAN_MINUTES) {
    return {
      legal: false,
      waitTime,
      span,
      reason: `Duty span is ${span} min (> ${MAX_DUTY_SPAN_MINUTES} min).`,
    };
  }

  return { legal: true, waitTime, span };
}

module.exports = {
  MIN_CONNECTION_MINUTES,
  MAX_DUTY_SPAN_MINUTES,
  MIN_DUTY_LEGS,
  MAX_DUTY_LEGS,
  toTimetableMap,
  checkDutyLegality,
};
