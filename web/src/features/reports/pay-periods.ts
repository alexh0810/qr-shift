import type { PayPeriod } from "../../types";
import type { TimesheetRow } from "./types";

export function localDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
  const part = (type: string) => parts.find((entry) => entry.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function periodsInRange(periods: PayPeriod[], start: string, end: string) {
  return periods.filter((period) => period.starts_on <= end && period.ends_on >= start);
}

export function rowInClosedPeriod(row: TimesheetRow, periods: PayPeriod[], timeZone: string) {
  return [row.clockInAt, row.clockOutAt].some((instant) => {
    const day = localDate(instant, timeZone);
    return periodsInRange(periods, day, day).length > 0;
  });
}

export function canClosePeriod(periods: PayPeriod[], start: string, end: string, today: string) {
  return start !== "" && end !== "" && start <= end && end < today && periodsInRange(periods, start, end).length === 0;
}
