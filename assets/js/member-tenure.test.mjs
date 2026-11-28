import assert from "node:assert/strict";
import {
  calculateMembershipDuration,
  formatMembershipDuration,
  getLimaDateString,
  getTenureMilestones,
  toDateOnlyString,
} from "./member-tenure.js";

assert.deepEqual(
  calculateMembershipDuration("2024-06-15", "2026-11-27"),
  {
    totalMonths: 29,
    years: 2,
    months: 5,
    days: 12,
    startDate: "2024-06-15",
  },
  "calculates elapsed calendar years, months, and days",
);
assert.equal(
  formatMembershipDuration(calculateMembershipDuration("2025-08-31", "2026-02-28")),
  "6 meses",
  "clamps month anniversaries to the last day of shorter months",
);
assert.equal(
  formatMembershipDuration(calculateMembershipDuration("2024-02-29", "2025-02-28")),
  "1 año",
  "handles leap-day anniversaries",
);
assert.equal(
  calculateMembershipDuration("2026-12-01", "2026-11-27"),
  null,
  "does not calculate a duration for a future start date",
);
assert.equal(toDateOnlyString("not-a-date"), null, "rejects invalid dates");
assert.deepEqual(
  getTenureMilestones(29).map(({ label }) => label),
  ["Sal de la Tierra", "Luz del Mundo", "Fuego del Espíritu"],
  "returns every earned tenure pin",
);
assert.deepEqual(getTenureMilestones(5), [], "returns no pin before six months");
assert.equal(
  getLimaDateString(new Date("2026-11-27T04:30:00.000Z")),
  "2026-11-26",
  "uses the Lima calendar day near midnight UTC",
);

console.log("member tenure: 8 passed");
