import type { TeamType } from "./teamService";

export type Permission =
  | "dashboard.view"
  | "marketing.view"
  | "marketing.create"
  | "marketing.edit"
  | "sales.view"
  | "sales.edit"
  | "stock.view"
  | "stock.edit"
  | "orders.view"
  | "orders.create"
  | "orders.edit"
  | "clinics.view"
  | "clinics.create"
  | "clinics.edit"
  | "team.view"
  | "team.edit"
  | "reports.view";

// Super Admin emails - มีสิทธิ์ทั้งหมดโดยไม่ต้องรอ approve
export const SUPER_ADMIN_EMAILS = [
  "agnetyaslee@gmail.com",
  "eliyas.kna@gmail.com",
];

export function isSuperAdmin(email?: string | null): boolean {
  if (!email) return false;
  return SUPER_ADMIN_EMAILS.includes(email.toLowerCase());
}

export type RolePermissions = {
  [key in TeamType]: Permission[];
};

// กำหนดสิทธิ์ตาม Role
export const ROLE_PERMISSIONS: RolePermissions = {
  marketing: [
    "dashboard.view",
    "marketing.view",
    "marketing.create",
    "marketing.edit",
    "sales.view", // ดูได้แต่แก้ไขไม่ได้
    "clinics.view", // ดูได้แต่แก้ไขไม่ได้
    "reports.view",
  ],
  sales: [
    "dashboard.view",
    "sales.view",
    "sales.edit",
    "orders.view",
    "orders.create",
    "orders.edit",
    "clinics.view",
    "clinics.create",
    "clinics.edit",
    "reports.view",
  ],
  operations: [
    "dashboard.view",
    "stock.view",
    "stock.edit",
    "orders.view",
    "orders.edit", // แก้ไขออเดอร์เพื่อจัดส่ง
    "clinics.view", // ดูข้อมูลคลินิกเพื่อจัดส่ง
    "team.view", // ดูทีมงาน
    "team.edit", // ปิด/เปิดใช้งานพนักงาน
  ],
  management: [
    // Management มีสิทธิ์ทั้งหมด
    "dashboard.view",
    "marketing.view",
    "marketing.create",
    "marketing.edit",
    "sales.view",
    "sales.edit",
    "stock.view",
    "stock.edit",
    "orders.view",
    "orders.create",
    "orders.edit",
    "clinics.view",
    "clinics.create",
    "clinics.edit",
    "team.view",
    "team.edit",
    "reports.view",
  ],
};

// ฟังก์ชันตรวจสอบสิทธิ์
export function hasPermission(userTeam: TeamType | undefined, permission: Permission): boolean {
  // ถ้ายังไม่มี team ให้ปฏิเสธการเข้าถึง (ต้องให้ Admin กำหนด team ก่อน)
  if (!userTeam) return false;

  const permissions = ROLE_PERMISSIONS[userTeam] || [];
  return permissions.includes(permission);
}

// ฟังก์ชันตรวจสอบสิทธิ์หลายตัว (ต้องมีทั้งหมด)
export function hasAllPermissions(userTeam: TeamType | undefined, permissions: Permission[]): boolean {
  return permissions.every(perm => hasPermission(userTeam, perm));
}

// ฟังก์ชันตรวจสอบสิทธิ์หลายตัว (มีอย่างน้อย 1 ตัว)
export function hasAnyPermission(userTeam: TeamType | undefined, permissions: Permission[]): boolean {
  return permissions.some(perm => hasPermission(userTeam, perm));
}

// ฟังก์ชันตรวจสอบว่าเป็น Management หรือไม่
export function isManagement(userTeam: TeamType | undefined): boolean {
  return userTeam === "management";
}

// ฟังก์ชันตรวจสอบว่าเป็น Sales หรือไม่
export function isSales(userTeam: TeamType | undefined): boolean {
  return userTeam === "sales";
}

// ฟังก์ชันตรวจสอบว่าเป็น Marketing หรือไม่
export function isMarketing(userTeam: TeamType | undefined): boolean {
  return userTeam === "marketing";
}

// ฟังก์ชันตรวจสอบว่าเป็น Operations หรือไม่
export function isOperations(userTeam: TeamType | undefined): boolean {
  return userTeam === "operations";
}

