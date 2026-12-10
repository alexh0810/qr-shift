import { connect } from "../src/db/client.js";
import { DEMO_STORE_PROFILES, buildShiftHistory, countOpenShifts, findDemoStores, reseedStore } from "../src/demo-stores.js";

const email = process.env.OWNER_EMAIL?.trim();
const databaseUrl = process.env.DATABASE_URL;
const timeZone = process.env.STORE_TIMEZONE?.trim() || "Europe/Helsinki";
const apply = process.argv.includes("--apply");
if (!email || !email.includes("@")) {
  throw new Error("OWNER_EMAIL is required");
}
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const db = connect(databaseUrl);
const now = new Date();
const targets = (await findDemoStores(db, email)).slice(0, DEMO_STORE_PROFILES.length);
console.log(`${targets.length} "Demo Payroll Store" ${targets.length === 1 ? "store" : "stores"} owned by ${email.toLowerCase()} on ${new URL(databaseUrl).host}.`);

for (const [index, store] of targets.entries()) {
  const profile = DEMO_STORE_PROFILES[index]!;
  if (apply) {
    const result = await reseedStore(db, store.id, profile, now, timeZone);
    console.log(`${store.id}: now "${profile.name}", ${profile.employeeNames.length} employees, ${result.timelogs} clock events, ${result.onShift} on shift.`);
  } else {
    const logs = buildShiftHistory(profile.employeeNames, now, timeZone);
    console.log(`${store.id}: would become "${profile.name}", ${profile.employeeNames.length} employees, ${logs.length} clock events, ${countOpenShifts(logs)} on shift. Its current employees, clock events, corrections and closed pay periods would be replaced.`);
  }
}
if (!apply) console.log("Dry run. Add --apply to write.");
process.exit(0);
