export const ROLES = ["marketing", "sales", "operations", "management", "super_admin"] as const;
export type Role = typeof ROLES[number];

export const FEATURES = [
  "dashboard",
  "marketing",
  "sales",
  "stock",
  "orders",
  "clinics",
  "team",
  "reports",
] as const;
export type Feature = typeof FEATURES[number];

export const ACTIONS = ["read", "create", "update", "delete"] as const;
export type Action = typeof ACTIONS[number];

const ALL_ACTIONS: Action[] = ["read", "create", "update", "delete"];

const ROLE_PERMISSIONS: Record<Role, Record<Feature, Action[]>> = {
  marketing: {
    dashboard: ["read"],
    marketing: ["read", "create", "update", "delete"],
    sales: ["read"],
    stock: [],
    orders: [],
    clinics: ["read"],
    team: [],
    reports: ["read"],
  },
  sales: {
    dashboard: ["read"],
    marketing: [],
    sales: ["read", "update"],
    stock: [],
    orders: ["read", "create", "update"],
    clinics: ["read", "create", "update", "delete"],
    team: [],
    reports: ["read"],
  },
  operations: {
    dashboard: ["read"],
    marketing: [],
    sales: [],
    stock: ["read", "create", "update", "delete"],
    orders: ["read", "update"],
    clinics: ["read"],
    team: ["read", "update"],
    reports: [],
  },
  management: {
    dashboard: ALL_ACTIONS,
    marketing: ALL_ACTIONS,
    sales: ALL_ACTIONS,
    stock: ALL_ACTIONS,
    orders: ALL_ACTIONS,
    clinics: ALL_ACTIONS,
    team: ALL_ACTIONS,
    reports: ALL_ACTIONS,
  },
  super_admin: {
    dashboard: ALL_ACTIONS,
    marketing: ALL_ACTIONS,
    sales: ALL_ACTIONS,
    stock: ALL_ACTIONS,
    orders: ALL_ACTIONS,
    clinics: ALL_ACTIONS,
    team: ALL_ACTIONS,
    reports: ALL_ACTIONS,
  },
};

export function isRole(value?: string | null): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function normalizeRole(value?: string | null): Role | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return isRole(normalized) ? (normalized as Role) : undefined;
}

export function can(role: Role | undefined | null, feature: Feature, action: Action): boolean {
  if (!role) return false;
  const allowed = ROLE_PERMISSIONS[role]?.[feature] || [];
  return allowed.includes(action);
}
