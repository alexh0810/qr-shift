"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Archive, Check, Loader2, PlusCircle } from "lucide-react";

import AuthGuard from "@/components/AuthGuard";
import { ErrorNotice } from "@/components/ErrorNotice";
import { adminNavItems } from "@/app/admin/adminNav";
import { ManagerWorkspaceShell } from "@/components/manager/ManagerWorkspaceShell";
import { WorkspacePanel } from "@/components/manager/WorkspacePanel";
import QrSettingsPanel from "@/components/QrSettingsPanel";
import StoreMembersPanel from "@/components/StoreMembersPanel";
import { createStoreEmployee, getOwnerStoreRoster, updateStoreEmployee } from "@/lib/client-api";
import type { MeDto } from "@/lib/api-types";
import { Employee, OwnerStoreSummary } from "@/types";

type StoreRoster = {
  store: OwnerStoreSummary;
  employees: Employee[];
};

type ManagerView = { qrToken: string; stores: MeDto["stores"] };

export default function StoreDetailPage() {
  const { storeId } = useParams<{ storeId: string }>();
  return (
    <AuthGuard>
      <StoreDetail storeId={storeId} />
    </AuthGuard>
  );
}

export function StoreDetail({ storeId, managerView }: { storeId: string; managerView?: ManagerView }) {
  const [storeRoster, setStoreRoster] = useState<StoreRoster | null>(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState("");
  const [rosterActionKey, setRosterActionKey] = useState<string | null>(null);
  const [rosterActionError, setRosterActionError] = useState("");
  const [newEmployeeName, setNewEmployeeName] = useState("");
  const [employeeNameDrafts, setEmployeeNameDrafts] = useState<Record<string, string>>({});
  const [pendingArchiveEmployeeId, setPendingArchiveEmployeeId] = useState<string | null>(null);

  const applyStoreRoster = (roster: StoreRoster) => {
    setStoreRoster(roster);
    setEmployeeNameDrafts(
      Object.fromEntries(
        roster.employees
          .filter((employee) => employee.status !== "archived")
          .map((employee) => [employee.id, employee.name]),
      ),
    );
  };

  const loadStoreRoster = async () => {
    setRosterLoading(true);
    setRosterError("");
    setRosterActionError("");

    try {
      const roster = await getOwnerStoreRoster(storeId);
      applyStoreRoster(roster);
      setNewEmployeeName("");
      setPendingArchiveEmployeeId(null);
    } catch (error) {
      setRosterError(
        error instanceof Error ? error.message : "QRShift couldn't load this store roster right now.",
      );
    } finally {
      setRosterLoading(false);
    }
  };

  useEffect(() => {
    void loadStoreRoster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const handleEmployeeDraftChange = (employeeId: string, value: string) => {
    setEmployeeNameDrafts((current) => ({
      ...current,
      [employeeId]: value,
    }));
  };

  const handleAddEmployee = async () => {
    if (!newEmployeeName.trim()) {
      setRosterActionError("Enter an employee name.");
      return;
    }

    setRosterActionKey(`add:${storeId}`);
    setRosterActionError("");

    try {
      await createStoreEmployee(storeId, newEmployeeName.trim());
      setNewEmployeeName("");
      await loadStoreRoster();
    } catch (error) {
      setRosterActionError(
        error instanceof Error ? error.message : "QRShift couldn't add that employee. Try again.",
      );
    } finally {
      setRosterActionKey(null);
    }
  };

  const handleRenameEmployee = async (employeeId: string) => {
    const nextName = employeeNameDrafts[employeeId]?.trim() ?? "";
    if (!nextName) {
      setRosterActionError("Enter an employee name.");
      return;
    }

    setRosterActionKey(`rename:${employeeId}`);
    setRosterActionError("");

    try {
      await updateStoreEmployee(storeId, employeeId, { name: nextName });
      await loadStoreRoster();
    } catch (error) {
      setRosterActionError(
        error instanceof Error ? error.message : "QRShift couldn't rename that employee. Try again.",
      );
    } finally {
      setRosterActionKey(null);
    }
  };

  const handleArchiveEmployee = async (employeeId: string) => {
    setRosterActionKey(`archive:${employeeId}`);
    setRosterActionError("");

    try {
      await updateStoreEmployee(storeId, employeeId, { status: "archived" });
      setPendingArchiveEmployeeId(null);
      await loadStoreRoster();
    } catch (error) {
      setRosterActionError(
        error instanceof Error ? error.message : "QRShift couldn't archive that employee. Try again.",
      );
    } finally {
      setRosterActionKey(null);
    }
  };

  const store = storeRoster?.store;
  const activeRosterEmployees =
    storeRoster?.employees.filter((employee) => employee.status !== "archived") ?? [];
  const archivedRosterCount =
    storeRoster?.employees.filter((employee) => employee.status === "archived").length ?? 0;

  return (
    <ManagerWorkspaceShell
      {...(managerView
        ? { qrToken: managerView.qrToken, currentPath: `/roster/${managerView.qrToken}` as const, stores: managerView.stores }
        : { workspaceLabel: "Admin console", workspaceName: store?.name ?? "Store", navItems: adminNavItems("stores") })}
    >
      <h1 className="font-display text-2xl font-semibold text-foreground sm:text-[1.75rem]">
        {managerView ? "Roster" : (store?.name ?? "Store")}
      </h1>

      <div
        className={`mt-4 grid gap-4 lg:items-start ${managerView ? "max-w-3xl" : "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"}`}
      >
        <WorkspacePanel
          eyebrow="Roster"
          title="Employees"
          statusBadge={
            archivedRosterCount > 0 ? (
              <span className="inline-flex min-h-[32px] items-center rounded-full border border-surfacestroke bg-background px-3 py-1 text-xs font-semibold text-text-muted">
                {archivedRosterCount} archived hidden from scan
              </span>
            ) : undefined
          }
        >
          <ErrorNotice message={rosterError} />

          <ErrorNotice message={rosterActionError} className="mt-4" />

          <div className="mt-4 flex flex-col gap-3 rounded-lg border border-surfacestroke bg-background px-4 py-4 sm:flex-row">
            <input
              type="text"
              value={newEmployeeName}
              onChange={(event) => setNewEmployeeName(event.target.value)}
              placeholder="Add employee name"
              aria-label="New employee name"
              className="h-11 w-full rounded-lg border border-surfacestroke bg-surface px-4 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <button
              type="button"
              onClick={() => void handleAddEmployee()}
              disabled={rosterLoading || rosterActionKey === `add:${storeId}`}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {rosterActionKey === `add:${storeId}` ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlusCircle className="h-4 w-4" />
              )}
              Add employee
            </button>
          </div>

          <div className="mt-4">
            {rosterLoading ? (
              <div className="flex min-h-[120px] items-center justify-center rounded-lg border border-dashed border-surfacestroke bg-background px-4">
                <div className="flex items-center gap-3 text-sm font-medium text-text-muted">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  Loading roster...
                </div>
              </div>
            ) : activeRosterEmployees.length > 0 ? (
              <div className="space-y-3">
                {activeRosterEmployees.map((employee) => {
                  const isArchiveConfirming = pendingArchiveEmployeeId === employee.id;
                  const renameActionKey = `rename:${employee.id}`;
                  const archiveActionKey = `archive:${employee.id}`;

                  return (
                    <div
                      key={employee.id}
                      className="rounded-lg border border-surfacestroke bg-background px-4 py-4"
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <div className="min-w-0 flex-1">
                          <input
                            type="text"
                            value={employeeNameDrafts[employee.id] ?? employee.name}
                            aria-label={`Name for ${employee.name}`}
                            onChange={(event) => handleEmployeeDraftChange(employee.id, event.target.value)}
                            className="h-11 w-full rounded-lg border border-surfacestroke bg-surface px-4 text-sm font-semibold text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void handleRenameEmployee(employee.id)}
                            disabled={rosterActionKey === archiveActionKey}
                            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-surfacestroke bg-surface px-3 text-sm font-bold text-foreground transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-70"
                          >
                            {rosterActionKey === renameActionKey ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="h-4 w-4" />
                            )}
                            Save
                          </button>

                          {isArchiveConfirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleArchiveEmployee(employee.id)}
                                disabled={rosterActionKey === renameActionKey}
                                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[color:#d64545] px-3 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                              >
                                {rosterActionKey === archiveActionKey ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Archive className="h-4 w-4" />
                                )}
                                Confirm archive
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingArchiveEmployeeId(null)}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-surfacestroke bg-surface px-3 text-sm font-bold text-foreground transition hover:border-primary hover:text-primary"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingArchiveEmployeeId(employee.id)}
                              disabled={rosterActionKey === renameActionKey}
                              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[color:rgba(214,69,69,0.24)] bg-[color:rgba(214,69,69,0.06)] px-3 text-sm font-bold text-[color:#b93a3a] transition hover:bg-[color:rgba(214,69,69,0.1)] disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              <Archive className="h-4 w-4" />
                              Archive
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-surfacestroke bg-background px-4 py-8 text-center">
                <p className="text-sm font-semibold text-foreground">No active employees</p>
                <p className="mt-2 text-sm text-text-muted">
                  Add a new employee above to keep this location ready for scanning.
                </p>
              </div>
            )}
          </div>

          {rosterError ? (
            <Link
              href={managerView ? "/stores" : "/admin"}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-lg border border-surfacestroke bg-surface px-4 text-sm font-bold text-foreground transition hover:border-primary hover:text-primary"
            >
              {managerView ? "My stores" : "All stores"}
            </Link>
          ) : null}
        </WorkspacePanel>

        {managerView ? null : (
          <div className="space-y-4">
            <StoreMembersPanel storeId={storeId} />
            <QrSettingsPanel storeId={storeId} />
          </div>
        )}
      </div>
    </ManagerWorkspaceShell>
  );
}
