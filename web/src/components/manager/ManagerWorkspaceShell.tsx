"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, LayoutGrid, Store, Users } from "lucide-react";

import { BrandMark } from "@/components/BrandMark";
import type { ManagerWorkspaceNavItem } from "@/components/manager/ManagerWorkspaceHeader";
import type { MeDto } from "@/lib/api-types";

type WorkspacePath = `/dashboard/${string}` | `/reports/${string}` | `/roster/${string}`;

interface ManagerWorkspaceShellProps {
  qrToken?: string;
  currentPath?: WorkspacePath;
  stores?: MeDto["stores"];
  navItems?: ManagerWorkspaceNavItem[];
  workspaceLabel?: string;
  workspaceName?: string;
  utilitySlot?: React.ReactNode;
  children: React.ReactNode;
  frameClassName?: string;
  contentClassName?: string;
}

const navConfig = [
  {
    label: "My stores",
    href: () => "/stores",
    icon: Store,
    match: "/stores",
  },
  {
    label: "Dashboard",
    href: (qrToken: string) => `/dashboard/${qrToken}`,
    icon: LayoutGrid,
    match: "/dashboard/",
  },
  {
    label: "Reports",
    href: (qrToken: string) => `/reports/${qrToken}`,
    icon: FileSpreadsheet,
    match: "/reports/",
  },
  {
    label: "Roster",
    href: (qrToken: string) => `/roster/${qrToken}`,
    icon: Users,
    match: "/roster/",
  },
] as const;

function buildDefaultNavItems(qrToken: string, currentPath: WorkspacePath): ManagerWorkspaceNavItem[] {
  return navConfig.map((item) => {
    const href = item.href(qrToken);

    return {
      label: item.label,
      href,
      active: currentPath === href || currentPath.startsWith(item.match),
    };
  });
}

export function ManagerWorkspaceShell({
  qrToken,
  currentPath,
  stores = [],
  navItems,
  workspaceLabel = "Store admin",
  workspaceName,
  utilitySlot,
  children,
  frameClassName = "",
  contentClassName = "",
}: ManagerWorkspaceShellProps) {
  const router = useRouter();
  const resolvedNavItems =
    navItems ?? (qrToken && currentPath ? buildDefaultNavItems(qrToken, currentPath) : []);
  const resolvedName = workspaceName ?? stores.find((store) => store.qr_token === qrToken)?.name ?? "QRShift";

  return (
    <div
      data-testid="workspace-frame"
      className={`min-h-screen bg-background lg:flex print:block print:bg-white ${frameClassName}`.trim()}
    >
      <aside className="border-b border-surfacestroke bg-surface lg:w-[248px] lg:shrink-0 lg:border-b-0 lg:border-r print:hidden">
        <div className="flex flex-col lg:sticky lg:top-0 lg:h-screen">
          <div className="flex min-w-0 items-center gap-3 px-4 pt-4 lg:px-5 lg:pt-5">
            <BrandMark showWordmark={false} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-text-muted">{workspaceLabel}</p>
              <p className="truncate font-display text-base font-semibold text-foreground">{resolvedName}</p>
            </div>
          </div>

          {qrToken && currentPath && stores.length > 1 ? (
            <label className="mx-4 mt-3 flex flex-col gap-1 text-xs font-medium text-text-muted lg:mx-5 lg:mt-5">
              Store
              <select
                value={qrToken}
                onChange={(event) => router.push(currentPath.replace(qrToken, event.target.value))}
                className="h-11 rounded-lg border border-surfacestroke bg-surface px-3 text-sm font-medium text-foreground"
              >
                {stores.map((store) => (
                  <option key={store.qr_token} value={store.qr_token}>
                    {store.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {resolvedNavItems.length > 0 ? (
            <nav
              aria-label="Manager navigation"
              className="flex gap-1 overflow-x-auto px-4 pt-3 lg:flex-col lg:px-3 lg:pt-6"
            >
              {resolvedNavItems.map((item) => {
                const Icon = navConfig.find((entry) => entry.label === item.label)?.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={item.active ? "page" : undefined}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                      item.active
                        ? "bg-primary/10 text-primary"
                        : "text-text-muted hover:bg-background hover:text-foreground"
                    }`}
                  >
                    {Icon ? <Icon className="h-4 w-4" /> : null}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          ) : null}

          {utilitySlot ? (
            <div className="flex flex-wrap gap-2 px-4 py-3 lg:mt-auto lg:flex-col lg:border-t lg:border-surfacestroke lg:p-4">
              {utilitySlot}
            </div>
          ) : (
            <div className="pb-3" />
          )}
        </div>
      </aside>

      <main className={`min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8 print:p-0 ${contentClassName}`.trim()}>
        <div className="mx-auto w-full max-w-[1360px]">{children}</div>
      </main>
    </div>
  );
}
