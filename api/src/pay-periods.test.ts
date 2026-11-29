import assert from "node:assert/strict";
import { test } from "node:test";

import { isValidTimeZone, localDate } from "./pay-periods.js";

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
