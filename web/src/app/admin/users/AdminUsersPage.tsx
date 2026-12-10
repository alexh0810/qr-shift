"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, LogOut, X } from "lucide-react";

import { adminNavItems } from "@/app/admin/adminNav";
import AuthGuard from "@/components/AuthGuard";
import { useConfirm } from "@/components/ConfirmDialog";
import { ErrorNotice } from "@/components/ErrorNotice";
import { ManagerWorkspaceShell } from "@/components/manager/ManagerWorkspaceShell";
import { WorkspacePanel } from "@/components/manager/WorkspacePanel";
import type { StoreMember } from "@/lib/api-types";
import type { OwnerStoreSummary } from "@/types";
import { addStoreManager, getOwnerStores, getStoreMembers, logout, removeStoreManager } from "@/lib/client-api";

type UserRow = { email: string; stores: { store: OwnerStoreSummary; role: StoreMember["role"] }[] };

const buttonClass =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-surfacestroke bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-background disabled:opacity-70";

function groupByEmail(entries: { store: OwnerStoreSummary; members: StoreMember[] }[]): UserRow[] {
  const rows = new Map<string, UserRow>();
  for (const { store, members } of entries) {
    for (const member of members) {
      const row = rows.get(member.email) ?? { email: member.email, stores: [] };
      row.stores.push({ store, role: member.role });
      rows.set(member.email, row);
    }
  }
  return Array.from(rows.values()).sort((a, b) => a.email.localeCompare(b.email));
}

function AdminUsers() {
  const [stores, setStores] = useState<OwnerStoreSummary[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [confirm, confirmDialog] = useConfirm();

  const load = useCallback(async () => {
    try {
      const ownerStores = await getOwnerStores();
      const entries = await Promise.all(
        ownerStores.map(async (store) => ({ store, members: await getStoreMembers(store.id) })),
      );
      setStores(ownerStores);
      setUsers(groupByEmail(entries));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn't load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Something went wrong. Try again.");
    } finally {
      await load();
      setBusy(false);
    }
  };

  return (
    <ManagerWorkspaceShell
      workspaceLabel="Admin console"
      workspaceName="Users"
      navItems={adminNavItems("users")}
      utilitySlot={
        <button
          type="button"
          onClick={async () => {
            try {
              await logout();
            } catch {
              // reload below shows the real state
            }
            window.location.reload();
          }}
          className={buttonClass}
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      }
    >
      <h1 className="font-display text-2xl font-semibold text-foreground sm:text-[1.75rem]">Users</h1>
      <ErrorNotice message={error ?? ""} className="mt-4" />

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <WorkspacePanel title="Who can sign in" className="min-w-0" bodyClassName="!p-0">
          {loading ? (
            <p className="flex items-center gap-2 px-5 py-5 text-sm text-text-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading users…
            </p>
          ) : users.length === 0 ? (
            <p className="px-5 py-5 text-sm text-text-muted">No users yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-background text-xs font-medium text-text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Email</th>
                    <th scope="col" className="px-5 py-3 font-medium">Stores</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.email} className="border-t border-surfacestroke">
                      <th scope="row" className="px-5 py-3 font-medium text-foreground">{user.email}</th>
                      <td className="px-5 py-3">
                        <ul className="flex flex-wrap gap-2">
                          {user.stores.map(({ store, role }) => (
                            <li
                              key={store.id}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-background py-1 pl-2 pr-1 text-xs font-medium text-foreground"
                            >
                              {store.name}
                              <span className="text-text-muted">· {role === "owner" ? "Owner" : "Manager"}</span>
                              {role === "manager" ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  aria-label={`Remove ${user.email} from ${store.name}`}
                                  onClick={async () => {
                                    const ok = await confirm({
                                      title: `Remove ${user.email} from ${store.name}?`,
                                      body: "They will lose access to this store.",
                                      confirmLabel: "Remove",
                                      danger: true,
                                    });
                                    if (ok) void run(() => removeStoreManager(store.id, user.email));
                                  }}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded text-text-muted hover:text-error"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <span className="w-1" />
                              )}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </WorkspacePanel>

        <WorkspacePanel title="Add manager">
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                for (const storeId of picked) {
                  await addStoreManager(storeId, email);
                }
                setEmail("");
                setPicked([]);
              });
            }}
          >
            <label className="block space-y-2">
              <span className="text-xs font-medium text-text-muted">Email</span>
              <input
                required
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@example.com"
                className="h-11 w-full rounded-lg border border-surfacestroke bg-background px-4 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <fieldset>
              <legend className="text-xs font-medium text-text-muted">Stores</legend>
              <div className="mt-2 space-y-1">
                {stores.map((store) => (
                  <label key={store.id} className="flex min-h-[44px] items-center gap-3 text-sm text-foreground">
                    <input
                      type="checkbox"
                      checked={picked.includes(store.id)}
                      onChange={(event) =>
                        setPicked((current) =>
                          event.target.checked ? [...current, store.id] : current.filter((id) => id !== store.id),
                        )
                      }
                      className="h-4 w-4 accent-[color:var(--color-accent-electric)]"
                    />
                    {store.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-text-muted">They sign in with this email and only see these stores.</p>
            <button
              type="submit"
              disabled={busy || picked.length === 0}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-60"
            >
              Add manager
            </button>
          </form>
        </WorkspacePanel>
      </div>
      {confirmDialog}
    </ManagerWorkspaceShell>
  );
}

export default function AdminUsersPage() {
  return (
    <AuthGuard>
      <AdminUsers />
    </AuthGuard>
  );
}
