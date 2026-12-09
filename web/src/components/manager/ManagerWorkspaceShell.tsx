"use client";

import Link from "next/link";
import { FileSpreadsheet, LayoutGrid } from "lucide-react";

import { BrandMark } from "@/components/BrandMark";
import type { ManagerWorkspaceNavItem } from "@/components/manager/ManagerWorkspaceHeader";

interface ManagerWorkspaceShellProps {
  qrToken?: string;
  currentPath?: `/dashboard/${string}` | `/reports/${string}`;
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
] as const;

function buildDefaultNavItems(
  qrToken: string,
  currentPath: `/dashboard/${string}` | `/reports/${string}`,
): ManagerWorkspaceNavItem[] {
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
  navItems,
  workspaceLabel = "Dashboard",
  workspaceName = "QRShift",
  utilitySlot,
  children,
  frameClassName = "",
  contentClassName = "",
}: ManagerWorkspaceShellProps) {
  const resolvedNavItems =
    navItems ?? (qrToken && currentPath ? buildDefaultNavItems(qrToken, currentPath) : []);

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
              <p className="truncate font-display text-base font-semibold text-foreground">{workspaceName}</p>
            </div>
          </div>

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
