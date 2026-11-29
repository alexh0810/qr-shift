import assert from "node:assert/strict";
import { test } from "node:test";

import { inClosedPeriod, isIsoDate, isValidTimeZone, localDate } from "./pay-periods.js";

test("localDate gives the calendar date in the store timezone", () => {
  const lateEvening = new Date("2026-04-20T22:30:00Z");
  assert.equal(localDate(lateEvening, "UTC"), "2026-04-20");
  assert.equal(localDate(lateEvening, "Europe/Helsinki"), "2026-04-21");
  assert.equal(localDate(new Date("2026-04-21T03:00:00Z"), "America/New_York"), "2026-04-20");
});

test("isValidTimeZone accepts IANA zones only", () => {
  assert.equal(isValidTimeZone("Europe/Helsinki"), true);
  assert.equal(isValidTimeZone("UTC"), true);
  for (const bad of ["Mars/Base", "", 42, null, "x".repeat(65)]) {
    assert.equal(isValidTimeZone(bad), false);
  }
});

test("isIsoDate accepts real calendar dates only", () => {
  assert.equal(isIsoDate("2026-02-28"), true);
  for (const bad of ["2026-02-30", "2026-2-1", "20260201", "", 7]) {
    assert.equal(isIsoDate(bad), false);
  }
});

test("inClosedPeriod matches inclusive local dates", () => {
  const periods = [{ starts_on: "2026-04-01", ends_on: "2026-04-15" }];
  assert.equal(inClosedPeriod(periods, [new Date("2026-04-15T20:59:00Z")], "Europe/Helsinki"), true);
  assert.equal(inClosedPeriod(periods, [new Date("2026-04-15T21:00:00Z")], "Europe/Helsinki"), false);
  assert.equal(inClosedPeriod(periods, [new Date("2026-03-31T23:00:00Z")], "UTC"), false);
});
