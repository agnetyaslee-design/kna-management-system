"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { doc, getDoc, collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import { usePermissions } from "@/lib/usePermissions";
import {
  ArrowLeft,
  MapPin,
  Phone,
  Mail,
  User,
  StickyNote,
  Box,
  Calendar,
  CreditCard,
  Image as ImageIcon,
  Link2,
  Users,
  Save,
  X,
  Plus,
} from 'lucide-react';
import Link from 'next/link';

// Types
import { updateClinic, type Clinic, type DoctorProfile } from "@/lib/clinicService";
import type { Order } from "@/lib/orderService";

// Helper Functions
function thb(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

function formatDate(timestamp: any) {
  if (!timestamp) return '-';
  // Handle Firebase Timestamp or JS Date or string
  const date = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

type DoctorDraft = {
  name: string;
  specialty: string;
  phone: string;
  lineId: string;
  notes: string;
};

const normalizeDoctor = (doctor?: DoctorProfile): DoctorDraft => ({
  name: doctor?.name || "",
  specialty: doctor?.specialty || "",
  phone: doctor?.phone || "",
  lineId: doctor?.lineId || "",
  notes: doctor?.notes || "",
});

export default function ClinicDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const { can, loading: permLoading } = usePermissions();

  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingExtra, setEditingExtra] = useState(false);
  const [savingExtra, setSavingExtra] = useState(false);
  const [extraDraft, setExtraDraft] = useState({
    gpsLat: "",
    gpsLng: "",
    mapUrl: "",
    openHours: "",
    doctors: [] as DoctorDraft[],
    imageUrls: [] as string[],
  });

  useEffect(() => {
    if (!id || !can("clinics", "read")) return;

    // Fetch Clinic
    const unsubClinic = onSnapshot(doc(db, COL.clinics, id), (doc) => {
      if (doc.exists()) {
        setClinic({ id: doc.id, ...doc.data() } as Clinic);
      } else {
        setClinic(null);
      }
      setLoading(false);
    });

    // Fetch Orders (Removed orderBy to avoid index issues for now)
    const unsubOrders = can("orders", "read")
      ? onSnapshot(
          query(collection(db, COL.orders), where("clinicId", "==", id)),
          (snapshot) => {
            const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));
            // Client-side sort
            data.sort((a, b) => {
              const tA = a.createdAt?.toMillis?.() || 0;
              const tB = b.createdAt?.toMillis?.() || 0;
              return tB - tA;
            });
            setOrders(data);
          }
        )
      : () => {};

    return () => {
      unsubClinic();
      unsubOrders();
    };
  }, [id, can]);

  useEffect(() => {
    if (!clinic) return;
    setExtraDraft({
      gpsLat: clinic.gpsLat !== undefined && clinic.gpsLat !== null ? String(clinic.gpsLat) : "",
      gpsLng: clinic.gpsLng !== undefined && clinic.gpsLng !== null ? String(clinic.gpsLng) : "",
      mapUrl: clinic.mapUrl || "",
      openHours: clinic.openHours || "",
      doctors: (clinic.doctors || []).map(normalizeDoctor),
      imageUrls: clinic.imageUrls || [],
    });
  }, [clinic]);

  if (loading || permLoading) {
    return (
      <AppLayout>
        <div className="h-screen flex items-center justify-center text-slate-500">
          กำลังโหลดข้อมูล...
        </div>
      </AppLayout>
    );
  }

  if (!can("clinics", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  if (!clinic) {
    return (
      <AppLayout>
        <div className="p-8 text-center">
          <h2 className="text-xl font-bold text-slate-800">ไม่พบข้อมูลคลินิก</h2>
          <Link href="/clinics" className="text-blue-600 hover:underline mt-4 inline-block">
            กลับหน้ารวม
          </Link>
        </div>
      </AppLayout>
    );
  }

  // Stats - Use values from clinic document directly for consistency
  const totalSpent = clinic.totalRevenue || 0;
  const totalOrders = clinic.totalOrders || 0;
  // Calculate completed orders from actual orders list or fallback
  const completedOrders = orders.filter(o => o.status === 'delivered' || o.status === 'shipped').length;
  const hasGps =
    clinic.gpsLat !== undefined &&
    clinic.gpsLat !== null &&
    clinic.gpsLng !== undefined &&
    clinic.gpsLng !== null;
  const mapLink = clinic.mapUrl || (hasGps ? `https://www.google.com/maps?q=${clinic.gpsLat},${clinic.gpsLng}` : "");

  const updateDoctorField = (index: number, key: keyof DoctorDraft, value: string) => {
    setExtraDraft((prev) => {
      const next = [...prev.doctors];
      next[index] = { ...next[index], [key]: value };
      return { ...prev, doctors: next };
    });
  };

  const addDoctor = () => {
    setExtraDraft((prev) => ({
      ...prev,
      doctors: [...prev.doctors, { name: "", specialty: "", phone: "", lineId: "", notes: "" }],
    }));
  };

  const removeDoctor = (index: number) => {
    setExtraDraft((prev) => ({
      ...prev,
      doctors: prev.doctors.filter((_, i) => i !== index),
    }));
  };

  const updateImage = (index: number, value: string) => {
    setExtraDraft((prev) => {
      const next = [...prev.imageUrls];
      next[index] = value;
      return { ...prev, imageUrls: next };
    });
  };

  const addImage = () => {
    setExtraDraft((prev) => ({ ...prev, imageUrls: [...prev.imageUrls, ""] }));
  };

  const removeImage = (index: number) => {
    setExtraDraft((prev) => ({
      ...prev,
      imageUrls: prev.imageUrls.filter((_, i) => i !== index),
    }));
  };

  const resetExtraDraft = () => {
    setExtraDraft({
      gpsLat: clinic.gpsLat !== undefined && clinic.gpsLat !== null ? String(clinic.gpsLat) : "",
      gpsLng: clinic.gpsLng !== undefined && clinic.gpsLng !== null ? String(clinic.gpsLng) : "",
      mapUrl: clinic.mapUrl || "",
      openHours: clinic.openHours || "",
      doctors: (clinic.doctors || []).map(normalizeDoctor),
      imageUrls: clinic.imageUrls || [],
    });
  };

  const saveExtra = async () => {
    setSavingExtra(true);
    try {
      const latRaw = extraDraft.gpsLat.trim();
      const lngRaw = extraDraft.gpsLng.trim();
      const lat = latRaw ? Number(latRaw) : null;
      const lng = lngRaw ? Number(lngRaw) : null;
      const gpsLat = Number.isFinite(lat) ? lat : null;
      const gpsLng = Number.isFinite(lng) ? lng : null;
      const doctors = extraDraft.doctors
        .map((doc) => ({
          name: doc.name.trim(),
          specialty: doc.specialty.trim(),
          phone: doc.phone.trim(),
          lineId: doc.lineId.trim(),
          notes: doc.notes.trim(),
        }))
        .filter((doc) => Object.values(doc).some((val) => val));
      const imageUrls = extraDraft.imageUrls.map((url) => url.trim()).filter(Boolean);

      await updateClinic(clinic.id, {
        gpsLat,
        gpsLng,
        mapUrl: extraDraft.mapUrl.trim(),
        openHours: extraDraft.openHours.trim(),
        doctors,
        imageUrls,
      });
      setEditingExtra(false);
    } catch (error) {
      console.error("Update clinic extra error:", error);
      alert("บันทึกข้อมูลเพิ่มเติมไม่สำเร็จ");
    } finally {
      setSavingExtra(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 pb-20">
        {/* Header */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <Link href="/clinics" className="inline-flex items-center text-slate-500 hover:text-blue-600 mb-4 transition-colors">
            <ArrowLeft size={20} className="mr-2" /> กลับหน้ารวม
          </Link>

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className={`h-20 w-20 rounded-2xl flex items-center justify-center text-3xl shadow-inner
                                ${clinic.type === 'beauty' ? 'bg-pink-100 text-pink-600' :
                  clinic.type === 'medical' ? 'bg-blue-100 text-blue-600' :
                    clinic.type === 'dental' ? 'bg-cyan-100 text-cyan-600' : 'bg-slate-100 text-slate-600'
                }`}>
                🏥
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-800">{clinic.name}</h1>
                <div className="flex flex-wrap items-center gap-2 mt-2 text-sm text-slate-500">
                  <span className="px-2 py-1 bg-slate-100 rounded-md font-medium">{clinic.id}</span>
                  <span>•</span>
                  <span>{clinic.type.toUpperCase()}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1"><MapPin size={14} /> {clinic.province}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {editingExtra ? (
                can("clinics", "update") && (
                  <>
                    <button
                      onClick={saveExtra}
                      disabled={savingExtra}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-medium shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all flex items-center gap-2 disabled:opacity-60"
                    >
                      <Save size={18} />
                      {savingExtra ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
                    </button>
                    <button
                      onClick={() => {
                        resetExtraDraft();
                        setEditingExtra(false);
                      }}
                      className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-medium hover:bg-slate-200 transition-all flex items-center gap-2"
                    >
                      <X size={18} /> ยกเลิก
                    </button>
                  </>
                )
              ) : (
                <>
                  {can("clinics", "update") && (
                    <button
                      onClick={() => setEditingExtra(true)}
                      className="px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl font-medium shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2"
                    >
                      <Plus size={18} /> เพิ่มข้อมูลคลินิก
                    </button>
                  )}
                  {can("orders", "create") && (
                    <Link href={`/sales/orders/new?clinicId=${clinic.id}`} target="_blank">
                      <button className="px-4 py-2 bg-blue-600 text-white rounded-xl font-medium shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all flex items-center gap-2">
                        <Box size={18} /> + เปิดออเดอร์
                      </button>
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
            <p className="text-slate-500 text-sm mb-1">ยอดซื้อรวม</p>
            <p className="text-2xl font-bold text-emerald-600">{thb(totalSpent)}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
            <p className="text-slate-500 text-sm mb-1">ออเดอร์ทั้งหมด</p>
            <p className="text-2xl font-bold text-blue-600">{num(totalOrders)}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
            <p className="text-slate-500 text-sm mb-1">ออเดอร์สำเร็จ</p>
            <p className="text-2xl font-bold text-purple-600">{num(completedOrders)}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
            <p className="text-slate-500 text-sm mb-1">วันที่เป็นสมาชิก</p>
            <p className="text-lg font-bold text-slate-800 mt-1">{formatDate(clinic.createdAt).split(' ')[0]}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Info */}
          <div className="space-y-6">
            {/* Contact Info */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 font-bold text-slate-700 flex items-center gap-2">
                <User size={18} /> ข้อมูลติดต่อ
              </div>
              <div className="p-4 space-y-4">
                <div>
                  <p className="text-xs text-slate-400 mb-1">ผู้ติดต่อหลัก</p>
                  <p className="font-medium text-slate-700">{clinic.contactPerson || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">เบอร์โทรศัพท์</p>
                  <div className="flex items-center gap-2 font-medium text-slate-700">
                    <Phone size={14} className="text-slate-400" />
                    {clinic.phone || clinic.contactPhone || '-'}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">อีเมล</p>
                  <div className="flex items-center gap-2 font-medium text-slate-700">
                    <Mail size={14} className="text-slate-400" />
                    {clinic.email || '-'}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Line ID</p>
                  <div className="flex items-center gap-2 font-medium text-green-600">
                    <span className="bg-green-100 p-1 rounded-md text-xs font-bold">L</span>
                    {clinic.lineId || '-'}
                  </div>
                </div>
              </div>
            </div>

            {/* Location */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 font-bold text-slate-700 flex items-center gap-2">
                <MapPin size={18} /> ที่อยู่
              </div>
              <div className="p-4">
                <p className="text-slate-600 leading-relaxed">{clinic.address || "-"}</p>
                <p className="text-slate-500 text-sm mt-2">{clinic.province} • {clinic.region}</p>
              </div>
            </div>

            {/* GPS & Hours */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 font-bold text-slate-700 flex items-center gap-2">
                <MapPin size={18} /> ตำแหน่ง & เวลาทำการ
              </div>
              <div className="p-4 space-y-4">
                {editingExtra ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-500">Latitude</span>
                        <input
                          type="number"
                          step="0.000001"
                          value={extraDraft.gpsLat}
                          onChange={(e) => setExtraDraft((prev) => ({ ...prev, gpsLat: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          placeholder="เช่น 13.7563"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-500">Longitude</span>
                        <input
                          type="number"
                          step="0.000001"
                          value={extraDraft.gpsLng}
                          onChange={(e) => setExtraDraft((prev) => ({ ...prev, gpsLng: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          placeholder="เช่น 100.5018"
                        />
                      </label>
                    </div>
                    <label className="block">
                      <span className="text-xs font-medium text-slate-500">Google Maps URL</span>
                      <div className="mt-1 flex items-center gap-2">
                        <Link2 size={14} className="text-slate-400" />
                        <input
                          value={extraDraft.mapUrl}
                          onChange={(e) => setExtraDraft((prev) => ({ ...prev, mapUrl: e.target.value }))}
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          placeholder="https://maps.google.com/..."
                        />
                      </div>
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-slate-500">เวลาทำการ</span>
                      <input
                        value={extraDraft.openHours}
                        onChange={(e) => setExtraDraft((prev) => ({ ...prev, openHours: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        placeholder="จ.-ศ. 09:00-18:00"
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-slate-400 mb-1">Latitude</p>
                        <p className="font-medium text-slate-700">
                          {clinic.gpsLat !== undefined && clinic.gpsLat !== null ? clinic.gpsLat : "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-1">Longitude</p>
                        <p className="font-medium text-slate-700">
                          {clinic.gpsLng !== undefined && clinic.gpsLng !== null ? clinic.gpsLng : "-"}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 mb-1">เวลาทำการ</p>
                      <p className="font-medium text-slate-700">{clinic.openHours || "-"}</p>
                    </div>
                    {mapLink && (
                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700"
                      >
                        <Link2 size={14} /> เปิดใน Google Maps
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Notes */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 font-bold text-slate-700 flex items-center gap-2">
                <StickyNote size={18} /> บันทึกเพิ่มเติม
              </div>
              <div className="p-4">
                <p className="text-slate-600 italic whitespace-pre-wrap">{clinic.notes || 'ไม่มีบันทึก'}</p>
              </div>
            </div>
          </div>

          {/* Right Column: Doctors / Gallery / Orders */}
          <div className="lg:col-span-2 space-y-6">
            {/* Doctors */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="font-bold text-slate-700 flex items-center gap-2">
                  <Users size={18} /> ทีมแพทย์และผู้เชี่ยวชาญ
                </div>
                {editingExtra && can("clinics", "update") && (
                  <button
                    onClick={addDoctor}
                    className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-lg hover:bg-slate-800 transition-colors flex items-center gap-1"
                  >
                    <Plus size={14} /> เพิ่มแพทย์
                  </button>
                )}
              </div>
              <div className="p-4">
                {editingExtra ? (
                  <div className="space-y-3">
                    {extraDraft.doctors.length === 0 && (
                      <div className="text-sm text-slate-400">ยังไม่มีข้อมูลแพทย์ เพิ่มข้อมูลได้เลย</div>
                    )}
                    {extraDraft.doctors.map((doc, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-500">แพทย์ #{idx + 1}</span>
                          <button
                            onClick={() => removeDoctor(idx)}
                            className="text-xs text-rose-600 hover:text-rose-700"
                          >
                            ลบ
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            value={doc.name}
                            onChange={(e) => updateDoctorField(idx, "name", e.target.value)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            placeholder="ชื่อแพทย์"
                          />
                          <input
                            value={doc.specialty}
                            onChange={(e) => updateDoctorField(idx, "specialty", e.target.value)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            placeholder="สาขา/ความเชี่ยวชาญ"
                          />
                          <input
                            value={doc.phone}
                            onChange={(e) => updateDoctorField(idx, "phone", e.target.value)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            placeholder="เบอร์ติดต่อ"
                          />
                          <input
                            value={doc.lineId}
                            onChange={(e) => updateDoctorField(idx, "lineId", e.target.value)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            placeholder="Line ID"
                          />
                        </div>
                        <textarea
                          value={doc.notes}
                          onChange={(e) => updateDoctorField(idx, "notes", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          placeholder="หมายเหตุเพิ่มเติม"
                          rows={2}
                        />
                      </div>
                    ))}
                  </div>
                ) : clinic.doctors && clinic.doctors.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {clinic.doctors.map((doc, idx) => (
                      <div key={`${doc.name}-${idx}`} className="rounded-xl border border-slate-200/70 p-4">
                        <div className="font-semibold text-slate-800">{doc.name}</div>
                        <div className="text-sm text-slate-500">{doc.specialty || "ไม่ระบุสาขา"}</div>
                        <div className="mt-3 space-y-1 text-sm text-slate-600">
                          <div className="flex items-center gap-2">
                            <Phone size={14} className="text-slate-400" />
                            {doc.phone || "-"}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="bg-green-100 text-green-700 text-[10px] font-bold px-1.5 py-0.5 rounded">LINE</span>
                            {doc.lineId || "-"}
                          </div>
                          {doc.notes && (
                            <div className="text-xs text-slate-400 mt-2">{doc.notes}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-slate-400">ยังไม่มีข้อมูลทีมแพทย์</div>
                )}
              </div>
            </div>

            {/* Gallery */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="font-bold text-slate-700 flex items-center gap-2">
                  <ImageIcon size={18} /> แกลเลอรีคลินิก
                </div>
                {editingExtra && can("clinics", "update") && (
                  <button
                    onClick={addImage}
                    className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-lg hover:bg-slate-800 transition-colors flex items-center gap-1"
                  >
                    <Plus size={14} /> เพิ่มรูป
                  </button>
                )}
              </div>
              <div className="p-4">
                {editingExtra ? (
                  <div className="space-y-3">
                    {extraDraft.imageUrls.length === 0 && (
                      <div className="text-sm text-slate-400">ยังไม่มีรูปภาพ เพิ่มลิงก์รูปภาพได้เลย</div>
                    )}
                    {extraDraft.imageUrls.map((url, idx) => (
                      <div key={idx} className="flex flex-col md:flex-row gap-3 items-start">
                        <input
                          value={url}
                          onChange={(e) => updateImage(idx, e.target.value)}
                          className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          placeholder="วางลิงก์รูปภาพ (https://...)"
                        />
                        <div className="flex items-center gap-2">
                          {url ? (
                            <img
                              src={url}
                              alt=""
                              className="h-16 w-24 rounded-lg object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="h-16 w-24 rounded-lg border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-400">
                              Preview
                            </div>
                          )}
                          <button
                            onClick={() => removeImage(idx)}
                            className="text-xs text-rose-600 hover:text-rose-700"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : clinic.imageUrls && clinic.imageUrls.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {clinic.imageUrls.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                        <img src={url} alt="" className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-slate-400">ยังไม่มีรูปภาพของคลินิก</div>
                )}
              </div>
            </div>

            {/* Orders */}
            {can("orders", "read") && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden min-h-[500px]">
                <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                  <div className="font-bold text-slate-700 flex items-center gap-2">
                    <Box size={18} /> ประวัติการสั่งซื้อ ({orders.length})
                  </div>
                  {can("orders", "create") && (
                    <Link href={`/sales/orders/new?clinicId=${clinic.id}`} target='_blank' className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition-colors">
                      + สร้างออเดอร์
                    </Link>
                  )}
                </div>

                <div className="p-0">
                  {orders.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                      {orders.map((order) => (
                        <div key={order.id} className="p-4 hover:bg-slate-50 transition-colors">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-3">
                              <div className={`mt-1 p-2 rounded-lg 
                                                              ${order.status === 'delivered' ? 'bg-emerald-100 text-emerald-600' :
                                  order.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                                    'bg-blue-100 text-blue-600'
                                }`}>
                                <Box size={20} />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-700">{order.orderNumber}</span>
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase
                                                                      ${order.status === 'delivered' ? 'bg-emerald-100 text-emerald-700' :
                                      order.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                                        'bg-slate-100 text-slate-700'
                                    }`}>
                                    {order.status}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                                  <Calendar size={12} /> {formatDate(order.createdAt)}
                                </div>
                                <div className="text-sm text-slate-500 mt-1">
                                  {order.items.length} รายการ: {order.items.map(i => i.product_name ? `${i.product_name} - ${i.variant_name}` : i.variant_name).join(', ')}
                                </div>
                              </div>
                            </div>

                            <div className="text-right">
                              <p className="font-bold text-slate-800 text-lg">{thb(order.total)}</p>
                              <div className={`text-xs font-medium inline-flex items-center gap-1
                                                              ${order.paymentStatus === 'paid' ? 'text-emerald-600' : 'text-orange-500'}`}>
                                <CreditCard size={12} />
                                {order.paymentStatus === 'paid' ? 'ชำระแล้ว' : 'รอชำระเงิน'}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-12 text-center text-slate-400">
                      <Box size={48} className="mx-auto mb-3 opacity-20" />
                      <p>ยังไม่มีประวัติการสั่งซื้อ</p>
                      <p className="text-xs text-slate-300 mt-1">(หากมีออเดอร์แล้ว แต่ไม่ขึ้น แสดงว่าต้องรอ Index หรือ clinicId ไม่ตรง)</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
