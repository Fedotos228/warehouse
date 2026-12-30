import type { Database } from "@/types/database"

export type AppRole = Database["public"]["Enums"]["app_role"]

export const ROLES: Record<AppRole, { label: string; description: string }> = {
  admin: { label: "Admin", description: "Users, settings, integrations" },
  manager: { label: "Manager / Approver", description: "Approves orders over the limit, sees reports" },
  parts: { label: "Parts", description: "Requests, suppliers, orders" },
  warehouse: { label: "Warehouse", description: "Receiving, issuing, counts" },
  maintenance: { label: "Maintenance", description: "Repair orders, PM, issues, inspections" },
  viewer: { label: "Viewer", description: "Read only" },
}

export const APP_ROLES = Object.keys(ROLES) as [AppRole, ...AppRole[]]
