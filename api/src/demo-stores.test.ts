import assert from "node:assert/strict";
import { test } from "node:test";

import { createDemoStoreWithTimelogs, getEmployeesByStoreId, getStoreById, getStoreTimelogs } from "./db/repo.js";
import { createTestDb } from "./db/test-db.js";
import { DEMO_STORE_PROFILES, buildShiftHistory, findDemoStores, reseedStore } from "./demo-stores.js";

const now = new Date("2026-12-10T10:30:00Z");

test("shift history alternates IN and OUT per person and never lies in the future", () => {
  const logs = buildShiftHistory(["Ann", "Bo", "Cy"], now, "Europe/Helsinki");
  assert.ok(logs.length > 40);
  assert.ok(logs.every((log) => log.timestamp <= now));
  for (const name of ["Ann", "Bo", "Cy"]) {
    const types = logs.filter((log) => log.employeeName === name).map((log) => log.type);
    types.forEach((type, index) => assert.equal(type, index % 2 === 0 ? "IN" : "OUT"));
  }
});

test("reseeding turns demo stores into named stores and keeps their QR token", async () => {
  const db = await createTestDb();
  const first = await createDemoStoreWithTimelogs(db, "owner@example.com");
  await createDemoStoreWithTimelogs(db, "owner@example.com");
  await createDemoStoreWithTimelogs(db, "other@example.com");

  const targets = await findDemoStores(db, "Owner@Example.com");
  assert.equal(targets.length, 2);

  await reseedStore(db, first.storeId, DEMO_STORE_PROFILES[0]!, now, "Europe/Helsinki");
  const store = await getStoreById(db, first.storeId);
  assert.equal(store?.name, "Kallio Coffee Bar");
  assert.equal(store?.qr_token, first.qrToken);
  assert.equal(store?.timezone, "Europe/Helsinki");
  const roster = await getEmployeesByStoreId(db, first.storeId);
  assert.deepEqual(roster.map((employee) => employee.name).sort(), [...DEMO_STORE_PROFILES[0]!.employeeNames].sort());
  const logs = await getStoreTimelogs(db, first.storeId);
  assert.ok(logs.length > 40);
  assert.equal((await findDemoStores(db, "owner@example.com")).length, 1);
});
