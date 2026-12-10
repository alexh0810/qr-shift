import { and, asc, eq, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";

import type { Db } from "./db/client.js";
import { corrections, employees, payPeriods, storeMembers, stores, timelogs } from "./db/schema.js";

export interface StoreProfile {
  name: string;
  employeeNames: string[];
}

export const DEMO_STORE_PROFILES: StoreProfile[] = [
  {
    name: "Kallio Coffee Bar",
    employeeNames: ["Aino Virtanen", "Mikko Laine", "Sara Nieminen", "Jonas Berg", "Emma Korhonen", "Leo Mäkinen"],
  },
  {
    name: "Harbor Bakery",
    employeeNames: ["Liisa Heikkinen", "Oskar Lindqvist", "Noora Salo", "Ville Koskinen", "Hanna Järvinen"],
  },
  {
    name: "Northside Grocery",
    employeeNames: ["Petri Hämäläinen", "Maria Santos", "Elias Rantanen", "Iida Lehtonen", "Tomas Novak", "Sofia Aalto", "Ahmed Khan"],
  },
  {
    name: "Ruoholahti Bistro",
    employeeNames: ["Kim Tran", "Nora Kim", "Marco Diaz", "Julia Wikström", "Antti Peltonen", "Eveliina Ojala"],
  },
];

const SHIFTS = [
  { start: 7, hours: 8 },
  { start: 10, hours: 8 },
  { start: 14, hours: 8 },
];
const HISTORY_DAYS = 13;

interface SeedLog {
  employeeName: string;
  type: "IN" | "OUT";
  timestamp: Date;
}

function localParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)!.value);
  return { year: value("year"), month: value("month"), day: value("day"), hour: value("hour"), minute: value("minute"), second: value("second") };
}

function zonedTime(year: number, month: number, day: number, minutesOfDay: number, timeZone: string) {
  const guess = Date.UTC(year, month - 1, day, 0, minutesOfDay);
  const seen = localParts(new Date(guess), timeZone);
  const offset = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute, seen.second) - guess;
  return new Date(guess - offset);
}

// Deterministic two-week schedule: each person works five days a week on a rotating shift, never in the future.
export function buildShiftHistory(employeeNames: string[], now: Date, timeZone: string): SeedLog[] {
  const today = localParts(now, timeZone);
  const logs: SeedLog[] = [];
  for (let daysAgo = HISTORY_DAYS; daysAgo >= 0; daysAgo -= 1) {
    const dayNumber = HISTORY_DAYS - daysAgo;
    employeeNames.forEach((employeeName, index) => {
      if ([0, 3].includes((dayNumber + index) % 7)) return;
      const shift = SHIFTS[(dayNumber + index) % SHIFTS.length]!;
      const jitterIn = ((index * 7 + dayNumber * 13) % 11) - 5;
      const jitterOut = ((index * 5 + dayNumber * 3) % 13) - 4;
      const startMinutes = shift.start * 60 + jitterIn;
      const start = zonedTime(today.year, today.month, today.day - daysAgo, startMinutes, timeZone);
      const end = zonedTime(today.year, today.month, today.day - daysAgo, startMinutes + shift.hours * 60 + jitterOut, timeZone);
      if (start.getTime() > now.getTime() - 5 * 60_000) return;
      logs.push({ employeeName, type: "IN", timestamp: start });
      if (end.getTime() <= now.getTime()) logs.push({ employeeName, type: "OUT", timestamp: end });
    });
  }
  return logs.sort((left, right) => left.timestamp.getTime() - right.timestamp.getTime());
}

export async function findDemoStores(db: Db, ownerEmail: string, demoName = "Demo Payroll Store") {
  return db
    .select({ id: stores.id, name: stores.name, created_at: stores.created_at })
    .from(stores)
    .innerJoin(storeMembers, eq(storeMembers.store_id, stores.id))
    .where(and(eq(storeMembers.email, ownerEmail.trim().toLowerCase()), eq(storeMembers.role, "owner"), eq(stores.name, demoName)))
    .orderBy(asc(stores.created_at));
}

// Replaces the roster and history of one store; its id, QR token, QR settings and members stay.
export async function reseedStore(db: Db, storeId: string, profile: StoreProfile, now: Date, timeZone: string) {
  const logs = buildShiftHistory(profile.employeeNames, now, timeZone);
  const employeeIdByName = new Map(profile.employeeNames.map((name) => [name, nanoid()]));
  await db.transaction(async (tx) => {
    const oldLogIds = (await tx.select({ id: timelogs.id }).from(timelogs).where(eq(timelogs.store_id, storeId))).map((row) => row.id);
    if (oldLogIds.length > 0) await tx.delete(corrections).where(inArray(corrections.timelog_id, oldLogIds));
    await tx.delete(payPeriods).where(eq(payPeriods.store_id, storeId));
    await tx.delete(timelogs).where(eq(timelogs.store_id, storeId));
    await tx.delete(employees).where(eq(employees.store_id, storeId));
    await tx.update(stores).set({ name: profile.name, timezone: timeZone }).where(eq(stores.id, storeId));
    await tx.insert(employees).values(
      profile.employeeNames.map((name) => ({ id: employeeIdByName.get(name)!, store_id: storeId, name, status: "active" as const, created_at: logs[0]?.timestamp ?? now })),
    );
    if (logs.length > 0) {
      await tx.insert(timelogs).values(
        logs.map((log) => ({ id: nanoid(), employee_id: employeeIdByName.get(log.employeeName)!, store_id: storeId, type: log.type, timestamp: log.timestamp })),
      );
    }
  });
  return { timelogs: logs.length, onShift: countOpenShifts(logs) };
}

export function countOpenShifts(logs: SeedLog[]) {
  const last = new Map<string, "IN" | "OUT">();
  for (const log of logs) last.set(log.employeeName, log.type);
  return [...last.values()].filter((type) => type === "IN").length;
}
