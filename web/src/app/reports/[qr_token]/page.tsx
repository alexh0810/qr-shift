"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { endOfDay, endOfWeek, format, parseISO, startOfDay, startOfWeek } from "date-fns";
import { AlertTriangle, Download, Loader2, LogOut, Printer, RefreshCw } from "lucide-react";

import AuthGuard from "@/components/AuthGuard";
import type { MeDto } from "@/lib/api-types";
import { ManagerWorkspaceHeader } from "@/components/manager/ManagerWorkspaceHeader";
import { ManagerWorkspaceShell } from "@/components/manager/ManagerWorkspaceShell";
import { WorkspacePanel } from "@/components/manager/WorkspacePanel";
import { AllEmployeesTimesheetTable } from "@/features/reports/components/AllEmployeesTimesheetTable";
import { EmployeeReportDetail } from "@/features/reports/components/EmployeeReportDetail";
import { ReasonDialog } from "@/features/reports/components/ReasonDialog";
import { attachCorrections } from "@/features/reports/corrections";
import { canClosePeriod, localDate, periodsInRange, rowInClosedPeriod } from "@/features/reports/pay-periods";
import { useIsPhoneWidth } from "@/features/reports/useIsPhoneWidth";
import {
  buildReportData,
  rebuildEmployeeReport,
  summarizeEmployeeReports,
  updateRowTime,
} from "@/features/reports/data-processing";
import {
  applyReportDrafts,
  pruneReportDrafts,
  readStoredReportDrafts,
  removeReportDraft,
  shouldUseLocalDraftForRow,
  upsertReportDraft,
  writeStoredReportDrafts,
} from "@/features/reports/drafts";
import type { ReportDraft, TimesheetRow } from "@/features/reports/types";
import { buildReportsCsv } from "@/features/reports/export";
import { useConfirm } from "@/components/ConfirmDialog";
import { closePayPeriod, getReportsSnapshot, logout, saveReportCorrection } from "@/lib/client-api";
import { Correction, Employee, PayPeriod, PublicStore, Timelog } from "@/types";

export default function ReportsPage({ params }: { params: { qr_token: string } }) {
  return (
    <AuthGuard qrToken={params.qr_token}>
      {(me) => <ReportsWorkspace qrToken={params.qr_token} stores={me.stores} />}
    </AuthGuard>
  );
}

function ReportsWorkspace({ qrToken, stores }: { qrToken: string; stores: MeDto["stores"] }) {
  const defaultStartDate = startOfWeek(new Date(), { weekStartsOn: 1 });
  const defaultEndDate = endOfWeek(new Date(), { weekStartsOn: 1 });

  const [store, setStore] = useState<PublicStore | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [allLogs, setAllLogs] = useState<Timelog[]>([]);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [payPeriods, setPayPeriods] = useState<PayPeriod[]>([]);
  const [timezone, setTimezone] = useState("UTC");
  const [pendingRow, setPendingRow] = useState<TimesheetRow | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateStrStart, setDateStrStart] = useState(format(defaultStartDate, "yyyy-MM-dd"));
  const [dateStrEnd, setDateStrEnd] = useState(format(defaultEndDate, "yyyy-MM-dd"));
  const [reportData, setReportData] = useState<ReturnType<typeof buildReportData>["employeeGroups"]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<"ALL" | string>("ALL");
  const [drafts, setDrafts] = useState<ReportDraft[]>([]);
  const isPhoneWidth = useIsPhoneWidth();

  const syncDrafts = useCallback(
    (nextDrafts: ReportDraft[]) => {
      setDrafts(nextDrafts);
      writeStoredReportDrafts(qrToken, nextDrafts);
    },
    [qrToken],
  );

  const fetchSnapshot = useCallback(async () => {
    const snapshot = await getReportsSnapshot(qrToken);
    setStore(snapshot.store);
    setEmployees(snapshot.employees);
    setAllLogs(snapshot.timelogs);
    setCorrections(snapshot.corrections);
    setPayPeriods(snapshot.payPeriods);
    setTimezone(snapshot.timezone);
  }, [qrToken]);

  const fetchAndCalculate = useCallback(async () => {
    if (!store) {
      return;
    }

    setCalculating(true);
    setError(null);

    try {
      const filterStart = startOfDay(new Date(dateStrStart));
      const filterEnd = endOfDay(new Date(dateStrEnd));
      const currentTime = new Date();

      const nextReportData = buildReportData(employees, allLogs, {
        rangeStart: filterStart,
        rangeEnd: filterEnd,
        currentTime,
        missingOutStrategy: "endOfDay",
      });
      const prunedDrafts = pruneReportDrafts(drafts, allLogs, currentTime);
      const mergedReports = applyReportDrafts(nextReportData.employeeGroups, prunedDrafts);

      if (JSON.stringify(prunedDrafts) !== JSON.stringify(drafts)) {
        syncDrafts(prunedDrafts);
      }

      setReportData(attachCorrections(mergedReports, corrections));
    } catch {
      setError("Failed to fetch and calculate reports.");
    } finally {
      setCalculating(false);
    }
  }, [allLogs, corrections, dateStrEnd, dateStrStart, drafts, employees, store, syncDrafts]);

  useEffect(() => {
    setDrafts(readStoredReportDrafts(qrToken));
  }, [qrToken]);

  useEffect(() => {
    fetchSnapshot()
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : "Failed to load store data.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [fetchSnapshot]);

  useEffect(() => {
    if (employees.length > 0 && store) {
      fetchAndCalculate();
    }
  }, [employees, fetchAndCalculate, store]);

  useEffect(() => {
    if (selectedEmployeeId === "ALL") {
      return;
    }

    const selectionExists = employees.some((employee) => employee.id === selectedEmployeeId);
    if (!selectionExists) {
      setSelectedEmployeeId("ALL");
    }
  }, [employees, selectedEmployeeId]);

  const selectedReport = useMemo(() => {
    if (selectedEmployeeId === "ALL") {
      return null;
    }

    return reportData.find((report) => report.employee.id === selectedEmployeeId) ?? null;
  }, [reportData, selectedEmployeeId]);
  const selectedEmployee = useMemo(() => {
    if (selectedEmployeeId === "ALL") {
      return null;
    }

    return employees.find((employee) => employee.id === selectedEmployeeId) ?? null;
  }, [employees, selectedEmployeeId]);

  const globalSummary = useMemo(() => summarizeEmployeeReports(reportData), [reportData]);

  const refetchAfterCorrection = useCallback(
    () => fetchSnapshot().catch(() => setSaveError("Failed to load store data. Refresh to see the saved times.")),
    [fetchSnapshot],
  );

  const updateTimesheetRow = useCallback(
    async (employeeId: string, rowIndex: number, field: "clockIn" | "clockOut", value: string) => {
      let updatedRow: TimesheetRow | null = null;
      let previousRow: TimesheetRow | null = null;

      setReportData((currentReports) =>
        currentReports.map((report) => {
          if (report.employee.id !== employeeId) {
            return report;
          }

          const nextRows = report.timesheetRows.map((row, index) => {
            if (index !== rowIndex) {
              return row;
            }

            previousRow = row;
            const nextRow = updateRowTime(row, field, value);
            if (nextRow !== row) {
              updatedRow = nextRow;
            }

            return nextRow;
          });

          return rebuildEmployeeReport(report.employee, nextRows);
        }),
      );

      if (!updatedRow) {
        return;
      }

      const committedRow = updatedRow as TimesheetRow;

      if ((previousRow && rowInClosedPeriod(previousRow, payPeriods, timezone)) || rowInClosedPeriod(committedRow, payPeriods, timezone)) {
        setSaveError("This shift is in a closed pay period.");
        await refetchAfterCorrection();
        return;
      }

      const now = new Date();
      const usesLocalDraft =
        field === "clockOut" &&
        previousRow &&
        shouldUseLocalDraftForRow(previousRow, now);

      if (usesLocalDraft) {
        const expectedElapsedClockOut = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const nextDrafts =
          value === expectedElapsedClockOut
            ? removeReportDraft(drafts, committedRow.employeeId, committedRow.clockInLogId)
            : upsertReportDraft(drafts, {
                employeeId: committedRow.employeeId,
                clockInLogId: committedRow.clockInLogId,
                draftClockOutAt: committedRow.clockOutAt.toISOString(),
                savedAt: now.toISOString(),
              });

        syncDrafts(nextDrafts);
        return;
      }

      setPendingRow(committedRow);
    },
    [drafts, payPeriods, refetchAfterCorrection, syncDrafts, timezone],
  );

  const confirmCorrection = useCallback(
    async (reason: string) => {
      const row = pendingRow;
      setPendingRow(null);
      if (!row) {
        return;
      }

      setSaveError(null);
      try {
        await saveReportCorrection(qrToken, row, reason);
      } catch (failure) {
        setSaveError(
          failure instanceof Error ? failure.message : "QRShift couldn't save that report correction. Try again.",
        );
      }
      await refetchAfterCorrection();
    },
    [pendingRow, qrToken, refetchAfterCorrection],
  );

  const cancelCorrection = useCallback(async () => {
    setPendingRow(null);
    await refetchAfterCorrection();
  }, [refetchAfterCorrection]);

  const closeSelectedPeriod = useCallback(async () => {
    const label = `${format(parseISO(dateStrStart), "dd-MM-yyyy")} to ${format(parseISO(dateStrEnd), "dd-MM-yyyy")}`;
    const ok = await confirm({
      title: `Close ${label}?`,
      body: "Shifts in it can no longer be edited.",
      confirmLabel: "Close period",
      danger: true,
    });
    if (!ok) return;
    setSaveError(null);
    try {
      await closePayPeriod(qrToken, dateStrStart, dateStrEnd);
    } catch (failure) {
      setSaveError(failure instanceof Error ? failure.message : "QRShift couldn't close that period. Try again.");
    }
    await refetchAfterCorrection();
  }, [confirm, dateStrEnd, dateStrStart, qrToken, refetchAfterCorrection]);

  const downloadCsv = useCallback(() => {
    const csv = buildReportsCsv(
      reportData,
      globalSummary,
      selectedEmployeeId,
      store?.name,
      dateStrStart,
      dateStrEnd,
    );

    if (!csv) {
      return;
    }

    const blob = new Blob([csv.content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", csv.fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }, [dateStrEnd, dateStrStart, globalSummary, reportData, selectedEmployeeId, store?.name]);

  const allEmployeesEmptyMessage =
    employees.length === 0
      ? "No employees available for this store."
      : calculating
        ? "Calculating..."
        : "No shifts logged in this period.";
  const summaryHours =
    selectedEmployeeId === "ALL"
      ? globalSummary.totalHoursDecimal
      : (selectedReport?.totalHours ?? 0);
  const workedDayCount = selectedReport?.dailySummaries.length ?? 0;
  const summaryTitle = selectedEmployeeId === "ALL" ? "All employees" : (selectedEmployee?.name ?? "Employee");
  const summaryMeta =
    selectedEmployeeId === "ALL"
      ? `${reportData.length} employee${reportData.length === 1 ? "" : "s"}`
      : `${workedDayCount} worked day${workedDayCount === 1 ? "" : "s"}`;
  const anomalyCount = reportData.reduce(
    (total, report) => total + report.timesheetRows.filter((row) => row.shiftState === "autoClosed").length,
    0,
  );

  const rangePeriods = periodsInRange(payPeriods, dateStrStart, dateStrEnd);
  const closable = canClosePeriod(payPeriods, dateStrStart, dateStrEnd, localDate(new Date(), timezone));

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error && !store) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <p className="font-bold text-error">{error}</p>
      </div>
    );
  }

  return (
    <ManagerWorkspaceShell qrToken={qrToken} currentPath={`/reports/${qrToken}`} stores={stores}>
      <div className="space-y-5 px-0" {...(pendingRow ? ({ inert: "" } as object) : {})}>
        <ManagerWorkspaceHeader
          eyebrow="Reports"
          title={store?.name ?? "QRShift"}
          meta={
            <p className="text-sm font-medium text-text-muted">
              {format(new Date(dateStrStart), "dd-MM-yyyy")} to {format(new Date(dateStrEnd), "dd-MM-yyyy")}
            </p>
          }
          primaryAction={
            reportData.length > 0 ? (
              <div className="flex flex-col gap-3 sm:flex-row print:hidden">
              <button
                onClick={() => window.print()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-surfacestroke bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-background"
              >
                <Printer className="h-4 w-4" />
                <span>Print / PDF</span>
              </button>
              <button
                onClick={downloadCsv}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark"
              >
                <Download className="h-4 w-4" />
                <span>Export CSV</span>
              </button>
              </div>
            ) : null
          }
          secondaryAction={
            <button
              onClick={async () => {
                try {
                  await logout();
                } catch {
                  // reload below shows the real state
                }
                window.location.reload();
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-surfacestroke bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-background print:hidden"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          }
        />

        <WorkspacePanel className={isPhoneWidth ? "rounded-xl" : ""}>
          <div className="space-y-4">
            <div
              className={`rounded-xl px-4 py-4 sm:px-5 ${
                isPhoneWidth
                  ? "bg-primary/8"
                  : "border border-primary/15 bg-primary/8"
              }`}
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-primary">
                    Report summary
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p className="truncate text-lg font-bold tracking-[-0.03em] text-foreground sm:text-xl">
                      {summaryTitle}
                    </p>
                    <span className="inline-flex min-h-[30px] items-center rounded-full border border-surfacestroke bg-background/80 px-3 py-1 text-xs font-semibold text-text-muted">
                      {summaryMeta}
                    </span>
                  </div>
                </div>

                <div className="w-full rounded-lg border border-surfacestroke bg-background px-4 py-3 md:min-w-[220px] md:w-auto md:text-right">
                  <p className="text-xs font-medium text-text-muted">
                    Total hours
                  </p>
                  <p className="mt-2 font-mono-brand text-[clamp(2rem,4vw,3rem)] font-bold leading-none tracking-[-0.06em] text-foreground">
                    {summaryHours.toFixed(2)}
                    <span className="ml-2 text-[0.55em] tracking-[-0.04em] text-text-muted">h</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between print:hidden">
              <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap">
                <div className="flex min-h-[44px] flex-col gap-2 rounded-lg border border-surfacestroke bg-background px-3 py-3 sm:flex-row sm:items-center sm:rounded-xl">
                  <input
                    type="date"
                    value={dateStrStart}
                    onChange={(event) => setDateStrStart(event.target.value)}
                    className="min-h-[44px] rounded-lg border border-surfacestroke bg-surface px-3 py-2 text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary"
                  />
                  <span className="px-1 text-center text-sm font-semibold text-text-muted">to</span>
                  <input
                    type="date"
                    value={dateStrEnd}
                    onChange={(event) => setDateStrEnd(event.target.value)}
                    className="min-h-[44px] rounded-lg border border-surfacestroke bg-surface px-3 py-2 text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary"
                  />
                </div>

                <label className="flex min-h-[44px] min-w-0 flex-col justify-center rounded-lg border border-surfacestroke bg-background px-3 py-3 sm:min-w-[220px] sm:rounded-xl">
                  <span className="sr-only">Employee</span>
                  <select
                    value={selectedEmployeeId}
                    onChange={(event) => setSelectedEmployeeId(event.target.value)}
                    disabled={employees.length === 0}
                    className="min-h-[44px] rounded-lg border border-surfacestroke bg-surface px-3 py-2 text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="ALL">All employees</option>
                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row xl:justify-end">
                {closable ? (
                  <button
                    onClick={() => void closeSelectedPeriod()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-surfacestroke bg-background px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-surface sm:w-auto"
                  >
                    Close period
                  </button>
                ) : null}
                <button
                  onClick={async () => {
                    await fetchSnapshot();
                  }}
                  disabled={calculating}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-surfacestroke bg-background px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-surface disabled:opacity-70 sm:w-auto"
                >
                  <RefreshCw className={`h-4 w-4 ${calculating ? "animate-spin" : ""}`} />
                  <span>{calculating ? "Refreshing" : "Refresh"}</span>
                </button>
              </div>
            </div>
          </div>
        </WorkspacePanel>

        {anomalyCount > 0 ? (
          <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-4 text-sm text-amber-900">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <p className="font-medium">
                {anomalyCount} shift{anomalyCount === 1 ? "" : "s"} {anomalyCount === 1 ? "was" : "were"} auto-closed
                at midnight because clock-out was missing. Review highlighted rows before exporting.
              </p>
            </div>
          </div>
        ) : null}

        {rangePeriods.map((period) => (
          <div
            key={period.id}
            className="rounded-xl border border-surfacestroke bg-background px-4 py-4 text-sm font-medium text-text-muted"
          >
            Closed pay period {format(parseISO(period.starts_on), "dd-MM-yyyy")} to{" "}
            {format(parseISO(period.ends_on), "dd-MM-yyyy")} · closed by {period.closed_by} on{" "}
            {format(period.closed_at, "dd-MM-yyyy HH:mm")}
          </div>
        ))}

        {error || saveError ? (
          <div className="rounded-xl border border-[color:color-mix(in_srgb,var(--error)_24%,var(--color-border-soft))] bg-error/10 px-4 py-4 text-sm font-semibold text-error">
            {error ?? saveError}
          </div>
        ) : null}

        <div className="animate-in fade-in duration-300">
          {selectedEmployeeId === "ALL" ? (
            <div className="space-y-6">
              <AllEmployeesTimesheetTable
                reports={reportData}
                emptyMessage={allEmployeesEmptyMessage}
                onTimeChange={updateTimesheetRow}
              />
            </div>
          ) : (
            <EmployeeReportDetail
              employees={employees}
              selectedEmployeeId={selectedEmployeeId}
              selectedReport={selectedReport}
              onTimeChange={updateTimesheetRow}
            />
          )}
        </div>
      </div>
      {pendingRow ? <ReasonDialog onConfirm={confirmCorrection} onCancel={cancelCorrection} /> : null}
      {confirmDialog}
    </ManagerWorkspaceShell>
  );
}
