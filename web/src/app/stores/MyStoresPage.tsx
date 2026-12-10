"use client";

import Link from "next/link";
import { ChevronRight, LayoutGrid, LogOut } from "lucide-react";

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
      <h1 className="font-display text-2xl font-semibold sm:text-[1.75rem]">
        My stores
      </h1>
      <p className="mt-1 text-sm text-text-muted">
        Open a store to see its dashboard, reports and roster.
      </p>
      {me.stores.length === 0 ? (
        <div className="mt-4 rounded-xl border border-surfacestroke bg-surface p-5">
          <p className="text-base font-bold">No stores yet</p>
          <p className="mt-1 text-sm text-text-muted">
            Ask the store owner to add your email as a manager, or create a
            store in the Admin console.
          </p>
          <Link href="/admin" className={`${primaryClass} mt-4`}>
            Admin console
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-surfacestroke overflow-hidden rounded-xl border border-surfacestroke bg-surface lg:max-w-3xl">
          {me.stores.map((store) => (
            <li key={store.id}>
              <Link
                href={`/dashboard/${store.qr_token}`}
                className="flex min-h-[60px] items-center gap-3 px-5 py-3 transition-colors hover:bg-background"
              >
                <span className="min-w-0 flex-1 break-words font-semibold">
                  {store.name}
                </span>
                <span className="shrink-0 text-sm text-text-muted">
                  {store.role === "owner" ? "Owner" : "Manager"}
                </span>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-text-muted"
                  aria-hidden="true"
                />
              </Link>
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
