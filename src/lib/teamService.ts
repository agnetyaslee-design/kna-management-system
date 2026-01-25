import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  deleteDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { normalizeRole } from "@/lib/acl";

export type TeamType = "marketing" | "sales" | "management" | "operations";

export type TeamMember = {
  id: string;
  name: string;
  displayName?: string;
  email: string;
  phone?: string;
  team: TeamType;
  role: string;
  photoURL?: string;
  isActive: boolean;
  joinedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type AddTeamMemberInput = {
  name: string;
  email: string;
  phone?: string;
  team: TeamType;
  role: string;
  photoURL?: string;
};

export async function addTeamMember(input: AddTeamMemberInput) {
  if (!input.name?.trim()) throw new Error("กรุณาใส่ชื่อพนักงาน");
  if (!input.email?.trim()) throw new Error("กรุณาใส่อีเมล");
  if (!input.team) throw new Error("กรุณาเลือกทีม");

  const resolvedRole = normalizeRole(input.role) || input.team;
  const ref = await addDoc(collection(db, COL.users), {
    displayName: input.name.trim(),
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone?.trim() || "",
    team: input.team,
    role: resolvedRole,
    photoURL: input.photoURL || "",
    isActive: true,
    joinedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

export async function updateTeamMember(id: string, data: Partial<AddTeamMemberInput & { isActive: boolean }>) {
  const ref = doc(db, COL.users, id);
  const updates: Partial<AddTeamMemberInput & { isActive: boolean }> & { updatedAt?: any } = { ...data };
  if (data.team && !data.role) {
    updates.role = data.team;
  }
  await updateDoc(ref, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTeamMember(id: string) {
  await deleteDoc(doc(db, COL.users, id));
}

export function getTeamLabel(team: TeamType): string {
  const labels: Record<TeamType, string> = {
    marketing: "Marketing",
    sales: "Sales",
    management: "Management",
    operations: "Operations",
  };
  return labels[team] || team;
}

export function getTeamColor(team: TeamType): string {
  const colors: Record<TeamType, string> = {
    marketing: "bg-purple-100 text-purple-800",
    sales: "bg-blue-100 text-blue-800",
    management: "bg-amber-100 text-amber-800",
    operations: "bg-green-100 text-green-800",
  };
  return colors[team] || "bg-gray-100 text-gray-800";
}




