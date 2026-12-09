import type { ManagerWorkspaceNavItem } from "@/components/manager/ManagerWorkspaceHeader";

export function adminNavItems(active: "stores" | "users"): ManagerWorkspaceNavItem[] {
  return [
    { label: "Stores", href: "/admin", active: active === "stores" },
    { label: "Users", href: "/admin/users", active: active === "users" },
  ];
}
