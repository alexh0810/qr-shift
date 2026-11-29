import assert from "node:assert/strict";

import { parseReportsSnapshot } from "./client-api";
import { canClosePeriod, localDate, periodsInRange, rowInClosedPeriod } from "../features/reports/pay-periods";
import type { TimesheetRow } from "../features/reports/types";
import type { PayPeriod } from "../types";

const period: PayPeriod = { id: "p1", starts_on: "2026-04-01", ends_on: "2026-04-15", closed_at: new Date("2026-04-16T08:00:00Z"), closed_by: "bob@example.com" };
const row = (clockInAt: string, clockOutAt: string) => ({ clockInAt: new Date(clockInAt), clockOutAt: new Date(clockOutAt) }) as TimesheetRow;

assert.equal(localDate(new Date("2026-04-15T22:30:00Z"), "Europe/Helsinki"), "2026-04-16");
assert.equal(rowInClosedPeriod(row("2026-04-15T08:00:00Z", "2026-04-15T16:00:00Z"), [period], "UTC"), true);
assert.equal(rowInClosedPeriod(row("2026-04-15T22:30:00Z", "2026-04-16T02:00:00Z"), [period], "Europe/Helsinki"), false);
assert.equal(rowInClosedPeriod(row("2026-04-15T20:00:00Z", "2026-04-16T02:00:00Z"), [period], "UTC"), true);

assert.deepEqual(periodsInRange([period], "2026-04-10", "2026-04-20"), [period]);
assert.deepEqual(periodsInRange([period], "2026-04-16", "2026-04-20"), []);

assert.equal(canClosePeriod([period], "2026-04-16", "2026-04-30", "2026-05-01"), true);
assert.equal(canClosePeriod([period], "2026-04-16", "2026-05-01", "2026-05-01"), false);
assert.equal(canClosePeriod([period], "2026-04-10", "2026-04-20", "2026-05-01"), false);
assert.equal(canClosePeriod([], "2026-04-20", "2026-04-19", "2026-05-01"), false);
assert.equal(canClosePeriod([], "", "2026-04-19", "2026-05-01"), false);
assert.equal(canClosePeriod([], "2026-04-10", "", "2026-05-01"), false);

const parsed = parseReportsSnapshot({ store: { id: "s", name: "S", qr_token: "q" }, employees: [], timelogs: [] } as never);
assert.deepEqual([parsed.payPeriods, parsed.timezone], [[], "UTC"]);
