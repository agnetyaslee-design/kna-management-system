import {
  addDoc,
  collection,
  doc,
  deleteDoc,
  serverTimestamp,
  updateDoc,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";

export type ClinicType = "beauty" | "medical" | "dental" | "dermatology" | "wellness" | "other";
export type Region = "north" | "northeast" | "central" | "east" | "west" | "south" | "bangkok";

export type DoctorProfile = {
  name: string;
  specialty?: string;
  phone?: string;
  lineId?: string;
  notes?: string;
};

export type Clinic = {
  id: string;
  name: string;
  type: ClinicType;
  region: Region;
  province: string;
  address: string;
  phone: string;
  email?: string;
  lineId?: string;
  contactPerson: string;
  contactPhone?: string;
  salesRepId?: string; // พนักงาน Sales ที่ดูแล
  totalOrders: number;
  totalRevenue: number;
  lastOrderAt?: Timestamp;
  isActive: boolean;
  notes?: string;
  gpsLat?: number | null;
  gpsLng?: number | null;
  mapUrl?: string;
  openHours?: string;
  doctors?: DoctorProfile[];
  imageUrls?: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type AddClinicInput = {
  name: string;
  type: ClinicType;
  region: Region;
  province: string;
  address: string;
  phone: string;
  email?: string;
  lineId?: string;
  contactPerson: string;
  contactPhone?: string;
  salesRepId?: string;
  notes?: string;
  gpsLat?: number | null;
  gpsLng?: number | null;
  mapUrl?: string;
  openHours?: string;
  doctors?: DoctorProfile[];
  imageUrls?: string[];
};

export async function addClinic(input: AddClinicInput) {
  if (!input.name?.trim()) throw new Error("กรุณาใส่ชื่อคลินิก");
  if (!input.type) throw new Error("กรุณาเลือกประเภทคลินิก");
  if (!input.region) throw new Error("กรุณาเลือกภูมิภาค");

  const ref = await addDoc(collection(db, COL.clinics), {
    name: input.name.trim(),
    type: input.type,
    region: input.region,
    province: input.province?.trim() || "",
    address: input.address?.trim() || "",
    phone: input.phone?.trim() || "",
    email: input.email?.trim().toLowerCase() || "",
    lineId: input.lineId?.trim() || "",
    contactPerson: input.contactPerson?.trim() || "",
    contactPhone: input.contactPhone?.trim() || "",
    salesRepId: input.salesRepId || "",
    notes: input.notes?.trim() || "",
    totalOrders: 0,
    totalRevenue: 0,
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

export async function updateClinic(id: string, data: Partial<AddClinicInput & { isActive: boolean }>) {
  const ref = doc(db, COL.clinics, id);
  await updateDoc(ref, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteClinic(id: string) {
  await deleteDoc(doc(db, COL.clinics, id));
}

export function getClinicTypeLabel(type: ClinicType): string {
  const labels: Record<ClinicType, string> = {
    beauty: "คลินิกความงาม",
    medical: "คลินิกแพทย์",
    dental: "คลินิกทันตกรรม",
    dermatology: "คลินิกผิวหนัง",
    wellness: "Wellness Center",
    other: "อื่นๆ",
  };
  return labels[type] || type;
}

export function getRegionLabel(region: Region): string {
  const labels: Record<Region, string> = {
    north: "ภาคเหนือ",
    northeast: "ภาคอีสาน",
    central: "ภาคกลาง",
    east: "ภาคตะวันออก",
    west: "ภาคตะวันตก",
    south: "ภาคใต้",
    bangkok: "กรุงเทพฯ และปริมณฑล",
  };
  return labels[region] || region;
}

export function getClinicTypeColor(type: ClinicType): string {
  const colors: Record<ClinicType, string> = {
    beauty: "bg-pink-100 text-pink-800",
    medical: "bg-blue-100 text-blue-800",
    dental: "bg-cyan-100 text-cyan-800",
    dermatology: "bg-orange-100 text-orange-800",
    wellness: "bg-green-100 text-green-800",
    other: "bg-gray-100 text-gray-800",
  };
  return colors[type] || "bg-gray-100 text-gray-800";
}




