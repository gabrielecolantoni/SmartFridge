import { test } from "node:test";
import assert from "node:assert/strict";
import { findCategoryDays, suggestedExpiry } from "../src/utils/categoryExpiry.js";

test("category duration matches case and outer whitespace; missing rules stay null", () => {
  const rules = [{name: "Frutta", default_expiry_days: 7}, {name: "Verdura", default_expiry_days: null}];
  assert.equal(findCategoryDays(rules, " frutta "), 7);
  assert.equal(findCategoryDays(rules, "Verdura"), null);
  assert.equal(findCategoryDays(rules, "Altro"), null);
  assert.equal(findCategoryDays(rules, null), null);
});
test("calendar dates cross month, year, leap day and DST without shifts", () => {
  assert.equal(suggestedExpiry("2026-11-30", 7), "2026-12-07");
  assert.equal(suggestedExpiry("2026-12-30", 7), "2027-01-06");
  assert.equal(suggestedExpiry("2028-02-28", 1), "2028-02-29");
  assert.equal(suggestedExpiry("2026-03-28", 2), "2026-03-30");
  assert.equal(suggestedExpiry("2026-10-24", 2), "2026-10-26");
});
test("invalid dates, invalid durations and disabled rules never suggest a date", () => {
  for (const days of [null, 0, -1, 1.5, 3651, "7"]) assert.equal(suggestedExpiry("2026-11-30", days), "");
  for (const date of ["", "2026-02-30", "2026-13-01", "30/11/2026"]) assert.equal(suggestedExpiry(date, 7), "");
});
