"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import Link from 'next/link';
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import {
  addClinic,
  getClinicTypeLabel,
  getClinicTypeColor,
  getRegionLabel,
  type Clinic,
  type ClinicType,
  type Region,
} from "@/lib/clinicService";
import type { TeamMember } from "@/lib/teamService";



function thb(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

const PROVINCES = [
  "กรุงเทพมหานคร", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "เชียงใหม่", "เชียงราย",
  "ภูเก็ต", "ขอนแก่น", "อุดรธานี", "นครราชสีมา", "ชลบุรี", "ระยอง", "สงขลา",
  "นครปฐม", "สมุทรสาคร", "พิษณุโลก", "อุบลราชธานี", "สุราษฎร์ธานี", "หาดใหญ่",
];

export default function ClinicsPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [salesReps, setSalesReps] = useState<TeamMember[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRegion, setFilterRegion] = useState<Region | "all">("all");
  const [filterType, setFilterType] = useState<ClinicType | "all">("all");

  const [form, setForm] = useState({
    name: "",
    type: "beauty" as ClinicType,
    region: "bangkok" as Region,
    province: "",
    address: "",
    phone: "",
    email: "",
    lineId: "",
    contactPerson: "",
    contactPhone: "",
    salesRepId: "",
    notes: "",
  });

  useEffect(() => {
    if (!user || !can("clinics", "read")) return;

    const unsubClinics = onSnapshot(
      query(collection(db, COL.clinics), orderBy("name")),
      (snap) => {
        setClinics(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Clinic)));
      },
      (error) => {
        console.error("Error fetching clinics:", error);
        setNotice({ type: "error", text: "เกิดข้อผิดพลาดในการโหลดข้อมูลคลินิก" });
      }
    );

    const unsubSales = can("clinics", "create") || can("clinics", "update")
      ? onSnapshot(
          query(collection(db, COL.users), where("team", "==", "sales")),
          (snap) => {
            setSalesReps(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember)));
          },
          (error) => {
            console.error("Error fetching sales reps:", error);
          }
        )
      : () => {};

    return () => {
      unsubClinics();
      unsubSales();
    };
  }, [user, can]);

  const filteredClinics = useMemo(() => {
    return clinics.filter((c) => {
      if (filterRegion !== "all" && c.region !== filterRegion) return false;
      if (filterType !== "all" && c.type !== filterType) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        return (
          c.name?.toLowerCase().includes(term) ||
          c.province?.toLowerCase().includes(term) ||
          c.contactPerson?.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [clinics, filterRegion, filterType, searchTerm]);

  const totalRevenue = useMemo(() => {
    return clinics.reduce((sum, c) => sum + (c.totalRevenue || 0), 0);
  }, [clinics]);

  const totalOrders = useMemo(() => {
    return clinics.reduce((sum, c) => sum + (c.totalOrders || 0), 0);
  }, [clinics]);

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await addClinic(form);
      setForm({
        name: "", type: "beauty", region: "bangkok", province: "", address: "",
        phone: "", email: "", lineId: "", contactPerson: "", contactPhone: "",
        salesRepId: "", notes: "",
      });
      setShowForm(false);
      setNotice({ type: "success", text: "เพิ่มคลินิกเรียบร้อย" });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "เพิ่มไม่สำเร็จ" });
    }
  };

  if (loading || permLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">กำลังโหลด...</div>
      </div>
    );
  }

  if (!can("clinics", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  return (
    <AppLayout>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">🏥 คลินิก CRM</h1>
          <p className="text-slate-500">ลูกค้าคลินิกทั้งหมด {clinics.length} แห่ง</p>
        </div>
        {can("clinics", "create") && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="rounded-xl bg-blue-600 px-4 py-2.5 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700"
          >
            + เพิ่มคลินิก
          </button>
        )}
      </div>

      {notice && (
        <div
          className={[
            "mb-4 rounded-xl border p-4 text-sm",
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700",
          ].join(" ")}
        >
          {notice.text}
        </div>
      )}

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">คลินิกทั้งหมด</div>
          <div className="text-2xl font-bold text-slate-800">{num(clinics.length)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">ยอดขายรวม</div>
          <div className="text-2xl font-bold text-emerald-600">{thb(totalRevenue)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">ออเดอร์ทั้งหมด</div>
          <div className="text-2xl font-bold text-blue-600">{num(totalOrders)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">ยอดเฉลี่ย/คลินิก</div>
          <div className="text-2xl font-bold text-purple-600">
            {thb(clinics.length > 0 ? totalRevenue / clinics.length : 0)}
          </div>
        </div>
      </div>

      {/* Add Form */}
      {showForm && can("clinics", "create") && (
        <div className="mb-6 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-slate-800">เพิ่มคลินิกใหม่</h2>
          <form onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block lg:col-span-2">
              <span className="text-xs font-medium text-slate-600">ชื่อคลินิก</span>
              <input
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="ชื่อคลินิก"
                required
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">ประเภท</span>
              <select
                value={form.type}
                onChange={(e) => setForm((s) => ({ ...s, type: e.target.value as ClinicType }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
              >
                <option value="beauty">คลินิกความงาม</option>
                <option value="medical">คลินิกแพทย์</option>
                <option value="dermatology">คลินิกผิวหนัง</option>
                <option value="dental">คลินิกทันตกรรม</option>
                <option value="wellness">Wellness Center</option>
                <option value="other">อื่นๆ</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">ภูมิภาค</span>
              <select
                value={form.region}
                onChange={(e) => setForm((s) => ({ ...s, region: e.target.value as Region }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
              >
                <option value="bangkok">กรุงเทพฯ และปริมณฑล</option>
                <option value="central">ภาคกลาง</option>
                <option value="north">ภาคเหนือ</option>
                <option value="northeast">ภาคอีสาน</option>
                <option value="east">ภาคตะวันออก</option>
                <option value="west">ภาคตะวันตก</option>
                <option value="south">ภาคใต้</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">จังหวัด</span>
              <input
                value={form.province}
                onChange={(e) => setForm((s) => ({ ...s, province: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="กรุงเทพมหานคร"
                list="provinces"
              />
              <datalist id="provinces">
                {PROVINCES.map((p) => <option key={p} value={p} />)}
              </datalist>
            </label>
            <label className="block lg:col-span-3">
              <span className="text-xs font-medium text-slate-600">ที่อยู่</span>
              <input
                value={form.address}
                onChange={(e) => setForm((s) => ({ ...s, address: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="ที่อยู่เต็ม"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">โทรศัพท์</span>
              <input
                value={form.phone}
                onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="02-XXX-XXXX"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">อีเมล</span>
              <input
                value={form.email}
                onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
                type="email"
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="clinic@email.com"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Line ID</span>
              <input
                value={form.lineId}
                onChange={(e) => setForm((s) => ({ ...s, lineId: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="@clinicline"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">ผู้ติดต่อ</span>
              <input
                value={form.contactPerson}
                onChange={(e) => setForm((s) => ({ ...s, contactPerson: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="ชื่อผู้ติดต่อ"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">เบอร์ผู้ติดต่อ</span>
              <input
                value={form.contactPhone}
                onChange={(e) => setForm((s) => ({ ...s, contactPhone: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="08X-XXX-XXXX"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Sales ที่ดูแล</span>
              <select
                value={form.salesRepId}
                onChange={(e) => setForm((s) => ({ ...s, salesRepId: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
              >
                <option value="">-- ยังไม่ระบุ --</option>
                {salesReps.map((s) => {
                  const displayName = s.name || (s as any).displayName || "ไม่มีชื่อ";
                  return (
                    <option key={s.id} value={s.id}>{displayName}</option>
                  );
                })}
              </select>
            </label>
            <label className="block lg:col-span-3">
              <span className="text-xs font-medium text-slate-600">หมายเหตุ</span>
              <input
                value={form.notes}
                onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="บันทึกเพิ่มเติม..."
              />
            </label>
            <div className="lg:col-span-3 flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 font-medium text-white shadow-lg shadow-blue-200"
              >
                บันทึก
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border px-4 py-2.5 font-medium text-slate-600 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="🔍 ค้นหาคลินิก..."
          className="w-full sm:w-64 rounded-xl border px-4 py-2 text-sm"
        />
        <select
          value={filterRegion}
          onChange={(e) => setFilterRegion(e.target.value as Region | "all")}
          className="rounded-xl border px-3 py-2 text-sm"
        >
          <option value="all">ทุกภูมิภาค</option>
          <option value="bangkok">กรุงเทพฯ</option>
          <option value="central">ภาคกลาง</option>
          <option value="north">ภาคเหนือ</option>
          <option value="northeast">ภาคอีสาน</option>
          <option value="east">ภาคตะวันออก</option>
          <option value="west">ภาคตะวันตก</option>
          <option value="south">ภาคใต้</option>
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as ClinicType | "all")}
          className="rounded-xl border px-3 py-2 text-sm"
        >
          <option value="all">ทุกประเภท</option>
          <option value="beauty">คลินิกความงาม</option>
          <option value="medical">คลินิกแพทย์</option>
          <option value="dermatology">คลินิกผิวหนัง</option>
          <option value="wellness">Wellness</option>
        </select>
      </div>

      {/* Clinics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredClinics.map((clinic) => (
          <div
            key={clinic.id}
            className="rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-800 truncate">{clinic.name}</div>
                <div className="text-sm text-slate-500">{clinic.province}</div>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${getClinicTypeColor(clinic.type)}`}>
                {getClinicTypeLabel(clinic.type)}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-4 text-sm">
              <div>
                <div className="text-xs text-slate-400">ยอดสั่งซื้อ</div>
                <div className="font-semibold text-emerald-600">{thb(clinic.totalRevenue || 0)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">ออเดอร์</div>
                <div className="font-semibold text-slate-800">{clinic.totalOrders || 0}</div>
              </div>
            </div>

            <div className="mt-3 space-y-1 text-sm text-slate-600">
              {clinic.contactPerson && (
                <div className="flex items-center gap-2">
                  <span>👤</span>
                  <span className="truncate">{clinic.contactPerson}</span>
                </div>
              )}
              {clinic.phone && (
                <div className="flex items-center gap-2">
                  <span>📞</span>
                  <span>{clinic.phone}</span>
                </div>
              )}
            </div>

            <div className="mt-3 pt-3 border-t flex items-center justify-between">
              <span className="text-xs text-slate-400">{getRegionLabel(clinic.region)}</span>
              <Link href={`/clinics/${clinic.id}`} className="text-xs text-blue-600 hover:underline">
                ดูรายละเอียด
              </Link>
            </div>
          </div>
        ))}
      </div>

      {filteredClinics.length === 0 && (
        <div className="rounded-2xl border bg-white p-12 text-center">
          <div className="text-4xl mb-4">🏥</div>
          <div className="text-slate-500">ไม่พบคลินิกที่ตรงกับเงื่อนไข</div>
        </div>
      )}
    </AppLayout>
  );
}

