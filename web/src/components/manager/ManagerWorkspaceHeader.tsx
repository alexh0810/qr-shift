import { ArrowRight } from "lucide-react";
import Link from "next/link";

interface HeaderLinkAction {
  label: string;
  href: string;
  icon?: React.ReactNode;
}

type HeaderAction = React.ReactNode | HeaderLinkAction;

export interface ManagerWorkspaceNavItem {
  label: string;
  href: string;
  active?: boolean;
}

interface ManagerWorkspaceHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  meta?: React.ReactNode;
  metaLabel?: string;
  navItems?: ManagerWorkspaceNavItem[];
  primaryAction?: HeaderAction;
  secondaryAction?: HeaderAction;
  statusBadge?: React.ReactNode;
  supportingContent?: React.ReactNode;
  className?: string;
}

function isHeaderLinkAction(action: HeaderAction): action is HeaderLinkAction {
  return (
    typeof action === "object" &&
    action !== null &&
    "label" in action &&
    "href" in action
  );
}

function renderAction(action?: HeaderAction, tone: "primary" | "secondary" = "secondary") {
  if (!action) {
    return null;
  }

  if (isHeaderLinkAction(action)) {
    return (
      <Link
        href={action.href}
        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
          tone === "primary"
            ? "border-primary bg-primary text-white hover:bg-primary-dark"
            : "border-surfacestroke bg-surface text-foreground hover:border-border-strong hover:bg-background"
        }`}
      >
        {action.icon ?? <ArrowRight className="h-4 w-4" />}
        <span>{action.label}</span>
      </Link>
    );
  }

  return action;
}

export function ManagerWorkspaceHeader({
  eyebrow,
  title,
  description,
  meta,
  metaLabel,
  navItems,
  primaryAction,
  secondaryAction,
  statusBadge,
  supportingContent,
  className = "",
}: ManagerWorkspaceHeaderProps) {
  return (
    <header
      className={`pb-1 ${className}`.trim()}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl space-y-3">
            {eyebrow ? (
              <p className="text-xs font-medium text-text-muted">
                {eyebrow}
              </p>
            ) : null}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-2xl font-semibold tracking-[-0.01em] sm:text-[1.75rem] text-foreground">
                  {title}
                </h1>
                {statusBadge ? <div>{statusBadge}</div> : null}
              </div>
              {description ? (
                <p className="max-w-xl text-sm font-medium leading-6 text-text-muted sm:text-base">
                  {description}
                </p>
              ) : null}
              {meta ? (
                <div className="pt-1">
                  {metaLabel ? (
                    <p className="mb-1 text-xs font-medium text-text-muted">
                      {metaLabel}
                    </p>
                  ) : null}
                  {meta}
                </div>
              ) : null}
            </div>
          </div>

          {(secondaryAction || primaryAction) ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
              {renderAction(secondaryAction, "secondary")}
              {renderAction(primaryAction, "primary")}
            </div>
          ) : null}
        </div>

        {navItems && navItems.length > 0 ? (
          <div className="flex flex-wrap gap-2 border-t border-surfacestroke pt-4">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                  item.active
                    ? "border-primary bg-primary text-white shadow-[0_10px_24px_rgba(36,92,255,0.18)]"
                    : "border-surfacestroke bg-background text-foreground hover:border-border-strong hover:bg-surface"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        ) : null}

        {supportingContent ? (
          <div className="border-t border-surfacestroke pt-4">{supportingContent}</div>
        ) : null}
      </div>
    </header>
  );
}
