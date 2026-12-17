"use strict";

const { checkDutyLegality, toTimetableMap } = require("./duty");

const MAX_CREWS = 2;

/**
 * Compare two candidate plans. Returns negative if candidate A is strictly better than B.
 * Priority (Section 1b):
 *  1. Cover the most legs
 *  2. Use fewer crews
 *  3. Use the least total waiting time between consecutive legs within duties
 *
 * @param {{ coveredCount: number, crewCount: number, totalWait: number }} a
 * @param {{ coveredCount: number, crewCount: number, totalWait: number }} b
 * @returns {number}
 */
function compareCandidates(a, b) {
  if (a.coveredCount !== b.coveredCount) {
    return b.coveredCount - a.coveredCount;
  }
  if (a.crewCount !== b.crewCount) {
    return a.crewCount - b.crewCount;
  }
  if (a.totalWait !== b.totalWait) {
    return a.totalWait - b.totalWait;
  }
  return 0;
}

/**
 * Return true if two leg-ID lists share any leg.
 * @param {string[]} legsA
 * @param {string[]} legsB
 * @returns {boolean}
 */
function dutiesOverlap(legsA, legsB) {
  for (const legId of legsA) {
    if (legsB.includes(legId)) {
      return true;
    }
  }
  return false;
}

/**
 * Select the best combination of at most 2 legal, non-overlapping duties
 * from `proposals` for the given timetable snapshot.
 *
 * @param {string} snapshot
 * @param {Array<object>|Map<string, object>|object} timetableInput
 * @param {Record<string, string[]>} [proposals]
 * @returns {{ snapshot: string, selected: string[], uncovered: string[], status: "COMPLETE" | "PARTIAL" }}
 */
function selectBestPlan(snapshot, timetableInput, proposals = {}) {
  const timetable = toTimetableMap(timetableInput);
  const legalDuties = [];

  for (const [dutyId, legIds] of Object.entries(proposals)) {
    const check = checkDutyLegality(legIds, timetable);
    if (check.legal) {
      legalDuties.push({
        dutyId,
        legIds,
        waitTime: check.waitTime,
      });
    }
  }

  // 0 crews
  let best = {
    selected: [],
    coveredCount: 0,
    crewCount: 0,
    totalWait: 0,
  };

  // 1 crew
  for (let i = 0; i < legalDuties.length; i++) {
    const d1 = legalDuties[i];
    const candidate = {
      selected: [d1.dutyId],
      coveredCount: d1.legIds.length,
      crewCount: 1,
      totalWait: d1.waitTime,
    };
    if (compareCandidates(candidate, best) < 0) {
      best = candidate;
    }
  }

  // 2 crews (non-overlapping)
  for (let i = 0; i < legalDuties.length; i++) {
    const d1 = legalDuties[i];
    for (let j = i + 1; j < legalDuties.length; j++) {
      const d2 = legalDuties[j];
      if (dutiesOverlap(d1.legIds, d2.legIds)) {
        continue;
      }
      const candidate = {
        selected: [d1.dutyId, d2.dutyId],
        coveredCount: d1.legIds.length + d2.legIds.length,
        crewCount: 2,
        totalWait: d1.waitTime + d2.waitTime,
      };
      if (compareCandidates(candidate, best) < 0) {
        best = candidate;
      }
    }
  }

  const coveredSet = new Set();
  for (const dutyId of best.selected) {
    for (const legId of proposals[dutyId]) {
      coveredSet.add(legId);
    }
  }

  const uncovered = [];
  for (const legId of timetable.keys()) {
    if (!coveredSet.has(legId)) {
      uncovered.push(legId);
    }
  }

  return {
    snapshot,
    selected: best.selected,
    uncovered,
    status: uncovered.length === 0 ? "COMPLETE" : "PARTIAL",
  };
}

module.exports = {
  MAX_CREWS,
  compareCandidates,
  dutiesOverlap,
  selectBestPlan,
};
