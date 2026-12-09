"use client";

import { format } from "date-fns";

import { WorkspacePanel } from "@/components/manager/WorkspacePanel";
import { formatPayrollDuration } from "@/lib/time-calculation";
import { EditableTimeInput } from "./EditableTimeInput";
import { EditedBadge } from "./EditedBadge";
import { LocationFlag } from "./LocationFlag";
import { EmployeeReport, TimesheetRow } from "../types";
import { useIsPhoneWidth } from "../useIsPhoneWidth";

interface AllEmployeesTimesheetTableProps {
  reports: EmployeeReport[];
  emptyMessage: string;
  onTimeChange: (
    employeeId: string,
    rowIndex: number,
    field: "clockIn" | "clockOut",
    value: string,
  ) => void;
}

function rowStatusClassName(row: TimesheetRow): string {
  return row.shiftState === "autoClosed"
    ? "text-xs font-medium text-error"
    : "text-xs font-medium text-primary";
}

export function AllEmployeesTimesheetTable({
  reports,
  emptyMessage,
  onTimeChange,
}: AllEmployeesTimesheetTableProps) {
  const hasReports = reports.length > 0;
  const isPhoneWidth = useIsPhoneWidth();

  return (
    <WorkspacePanel
      title="Timesheet"
      bodyClassName="p-0"
      className={isPhoneWidth ? "rounded-xl" : ""}
    >
      {isPhoneWidth ? (
        <div className="space-y-4 p-3 sm:p-5">
          {!hasReports ? (
            <div className="rounded-xl border border-dashed border-surfacestroke bg-background px-4 py-10 text-center text-sm font-medium text-text-muted">
              {emptyMessage}
            </div>
          ) : (
            reports.map((report) => (
              <section
                key={report.employee.id}
                className="space-y-3"
              >
                <div className="flex items-start justify-between gap-3 rounded-lg border border-surfacestroke bg-background px-4 py-4">
                  <div>
                    <p className="font-bold text-foreground">{report.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-text-muted">
                      Total
                    </p>
                    <p className="mt-1 font-mono-brand font-bold text-foreground">
                      {formatPayrollDuration(report.totalMinutes)}
                    </p>
                  </div>
                </div>

                {report.timesheetRows.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-surfacestroke px-4 py-4 text-sm font-medium text-text-muted">
                    No shifts logged in this period.
                  </p>
                ) : (
                  report.timesheetRows.map((row, index) => (
                    <article
                      key={`${row.employeeId}-${row.date}-${row.clockIn}-${index}`}
                      className="space-y-4 rounded-lg border border-surfacestroke bg-background px-4 py-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-text-muted">
                            Date
                          </p>
                          <div className="mt-1 font-semibold text-foreground">
                            {format(row.clockInAt, "dd-MM-yyyy")}
                            <LocationFlag status={row.locationStatus} />
                            <EditedBadge row={row} />
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-medium text-text-muted">
                            Duration
                          </p>
                          <p className="mt-1 font-mono-brand font-semibold text-foreground">
                            {formatPayrollDuration(row.durationMinutes)}
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-3">
                        <label className="grid gap-2">
                          <span className="text-xs font-medium text-text-muted">
                            Clock In
                          </span>
                          <EditableTimeInput
                            value={row.clockIn}
                            onCommit={(value) => onTimeChange(report.employee.id, index, "clockIn", value)}
                            className="min-h-[44px] w-full rounded-lg border border-surfacestroke bg-background px-3 py-2 font-mono-brand text-sm outline-none focus:border-primary"
                          />
                        </label>

                        <label className="grid gap-2">
                          <span className="text-xs font-medium text-text-muted">
                            Clock Out
                          </span>
                          <EditableTimeInput
                            value={row.clockOut}
                            onCommit={(value) => onTimeChange(report.employee.id, index, "clockOut", value)}
                            className="min-h-[44px] w-full rounded-lg border border-surfacestroke bg-background px-3 py-2 font-mono-brand text-sm outline-none focus:border-primary"
                          />
                        </label>
                      </div>

                      {row.note ? (
                        <p className={rowStatusClassName(row)}>
                          {row.note}
                        </p>
                      ) : null}
                    </article>
                  ))
                )}

                {report.timesheetRows.length > 0 ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-surfacestroke bg-background px-4 py-4">
                    <div>
                      <p className="text-xs font-medium text-text-muted">
                        Total
                      </p>
                      <p className="mt-1 font-semibold text-foreground">{report.name}</p>
                    </div>
                    <p className="font-mono-brand font-bold text-foreground">
                      {formatPayrollDuration(report.totalMinutes)}
                    </p>
                  </div>
                ) : null}
              </section>
            ))
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-[720px] w-full border-collapse text-left">
            <thead>
              <tr className="border-y border-surfacestroke bg-background">
                <th className="px-5 py-4 text-xs font-medium text-text-muted md:px-6">
                  Name
                </th>
                <th className="px-5 py-4 text-xs font-medium text-text-muted md:px-6">
                  Date
                </th>
                <th className="px-5 py-4 text-xs font-medium text-text-muted md:px-6">
                  Clock In
                </th>
                <th className="px-5 py-4 text-xs font-medium text-text-muted md:px-6">
                  Clock Out
                </th>
                <th className="px-5 py-4 text-xs font-medium text-text-muted md:px-6">
                  Duration
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surfacestroke">
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-sm font-medium text-text-muted md:px-6">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                reports.flatMap((report) => [
                  <tr key={`${report.employee.id}-label`} className="bg-background/70">
                    <td className="px-5 py-4 align-top md:px-6">
                      <p className="font-bold text-foreground">{report.name}</p>
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold text-text-muted md:px-6">Total</td>
                    <td className="px-5 py-4 md:px-6"></td>
                    <td className="px-5 py-4 md:px-6"></td>
                    <td className="px-5 py-4 md:px-6">
                      <p className="font-mono-brand font-bold text-foreground">
                        {formatPayrollDuration(report.totalMinutes)}
                      </p>
                    </td>
                  </tr>,
                  ...report.timesheetRows.map((row, index) => (
                    <tr
                      key={`${row.employeeId}-${row.date}-${row.clockIn}-${index}`}
                      className="transition-colors hover:bg-background"
                    >
                      <td className="px-5 py-4 align-top md:px-6"></td>
                      <td className="px-5 py-4 font-medium text-foreground md:px-6">
                        {format(row.clockInAt, "dd-MM-yyyy")}
                        <LocationFlag status={row.locationStatus} />
                        <EditedBadge row={row} />
                      </td>
                      <td className="px-5 py-4 font-medium text-foreground md:px-6">
                        <EditableTimeInput
                          value={row.clockIn}
                          onCommit={(value) => onTimeChange(report.employee.id, index, "clockIn", value)}
                          className="min-h-[44px] w-28 rounded-lg border border-surfacestroke bg-background px-3 py-2 font-mono-brand text-sm outline-none focus:border-primary"
                        />
                      </td>
                      <td className="px-5 py-4 font-medium text-foreground md:px-6">
                        <EditableTimeInput
                          value={row.clockOut}
                          onCommit={(value) => onTimeChange(report.employee.id, index, "clockOut", value)}
                          className="min-h-[44px] w-28 rounded-lg border border-surfacestroke bg-background px-3 py-2 font-mono-brand text-sm outline-none focus:border-primary"
                        />
                      </td>
                      <td className="px-5 py-4 md:px-6">
                        <p className="font-mono-brand font-semibold text-foreground">
                          {formatPayrollDuration(row.durationMinutes)}
                        </p>
                        {row.note ? (
                          <p className={`mt-1 ${rowStatusClassName(row)}`}>
                            {row.note}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  )),
                ])
              )}
            </tbody>
          </table>
        </div>
      )}
    </WorkspacePanel>
  );
}
