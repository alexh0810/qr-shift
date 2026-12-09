"use client";

import Link from "next/link";
import { LayoutGrid, LogOut } from "lucide-react";

import AuthGuard from "@/components/AuthGuard";
import { ManagerWorkspaceShell } from "@/components/manager/ManagerWorkspaceShell";
import type { MeDto } from "@/lib/api-types";
import { logout } from "@/lib/client-api";

const buttonClass =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-surfacestroke bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-background";
const primaryClass =
  "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-primary bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-dark";

function MyStores({ me }: { me: MeDto }) {
  const isOwner = me.stores.some((store) => store.role === "owner");

  return (
    <ManagerWorkspaceShell
      workspaceLabel="Store admin"
      workspaceName={me.email}
      navItems={[{ label: "My stores", href: "/stores", active: true }]}
      utilitySlot={
        <>
          {isOwner ? (
            <Link href="/admin" className={buttonClass}>
              <LayoutGrid className="h-4 w-4" />
              <span>Admin console</span>
            </Link>
          ) : null}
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
        </>
      }
    >
      <h1 className="font-display text-2xl font-bold">My stores</h1>
      {me.stores.length === 0 ? (
        <div className="mt-4 rounded-xl border border-surfacestroke bg-surface p-5">
          <p className="text-base font-bold">No stores yet</p>
          <p className="mt-1 text-sm text-text-muted">
            Ask the store owner to add your email as a manager, or create a store in the Admin console.
          </p>
          <Link href="/admin" className={`${primaryClass} mt-4`}>
            Admin console
          </Link>
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {me.stores.map((store) => (
            <li key={store.id} className="min-w-0 rounded-xl border border-surfacestroke bg-surface p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 break-words font-display text-lg font-bold">{store.name}</h2>
                <span className="shrink-0 rounded-full border border-primary/15 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  {store.role === "owner" ? "Owner" : "Manager"}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/dashboard/${store.qr_token}`} className={primaryClass}>
                  Dashboard
                </Link>
                <Link href={`/reports/${store.qr_token}`} className={buttonClass}>
                  Reports
                </Link>
                <Link href={`/roster/${store.qr_token}`} className={buttonClass}>
                  Roster
                </Link>
                {store.role === "owner" ? (
                  <Link href={`/admin/stores/${store.id}`} className={buttonClass}>
                    Manage store
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </ManagerWorkspaceShell>
  );
}

export default function MyStoresPage() {
  return <AuthGuard>{(me) => <MyStores me={me} />}</AuthGuard>;
}
