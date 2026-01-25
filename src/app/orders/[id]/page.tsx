"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AccessDenied } from "@/components/AccessDenied";
import {
  getOrderStatusColor,
  getOrderStatusLabel,
  getPaymentStatusColor,
  getPaymentStatusLabel,
  type Order,
} from "@/lib/orderService";
import type { Clinic } from "@/lib/clinicService";
import { ArrowLeft, MapPin, Phone, Mail, User, CreditCard } from "lucide-react";

function thb(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

function fmtDate(ts: any) {
  if (!ts) return "-";
  try {
    const d: Date = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString("th-TH", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "-";
  }
}

export default function OrderDetailPage() {
  const params = useParams();
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const id = params?.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(true);

  useEffect(() => {
    if (!id || !can("orders", "read")) return;
    const unsub = onSnapshot(doc(db, COL.orders, id), (snap) => {
      if (snap.exists()) {
        setOrder({ id: snap.id, ...snap.data() } as Order);
      } else {
        setOrder(null);
      }
      setLoadingOrder(false);
    });
    return () => unsub();
  }, [id, can]);

  useEffect(() => {
    if (!order?.clinicId) {
      setClinic(null);
      return;
    }
    const unsub = onSnapshot(doc(db, COL.clinics, order.clinicId), (snap) => {
      setClinic(snap.exists() ? ({ id: snap.id, ...snap.data() } as Clinic) : null);
    });
    return () => unsub();
  }, [order?.clinicId]);

  const subtotal = useMemo(() => order?.subtotal || 0, [order]);
  const discount = useMemo(() => order?.discount || 0, [order]);
  const total = useMemo(() => order?.total || 0, [order]);

  if (loading || permLoading || loadingOrder || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">กำลังโหลด...</div>
      </div>
    );
  }

  if (!can("orders", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  if (!order) {
    return (
      <AppLayout>
        <div className="p-8 text-center">
          <h2 className="text-xl font-bold text-slate-800">ไม่พบออเดอร์</h2>
          <Link href="/orders" className="text-blue-600 hover:underline mt-4 inline-block">
            กลับหน้ารวมออเดอร์
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        {/* Header */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <Link href="/orders" className="inline-flex items-center text-slate-500 hover:text-blue-600 mb-4 transition-colors">
            <ArrowLeft size={18} className="mr-2" /> กลับหน้ารวม
          </Link>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-sm text-slate-500">เลขออเดอร์</div>
              <h1 className="text-2xl font-bold text-slate-800">{order.orderNumber}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${getOrderStatusColor(order.status)}`}>
                  {getOrderStatusLabel(order.status)}
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${getPaymentStatusColor(order.paymentStatus)}`}>
                  {getPaymentStatusLabel(order.paymentStatus)}
                </span>
              </div>
            </div>
            <div className="text-sm text-slate-500">
              วันที่สั่ง: <span className="font-medium text-slate-700">{fmtDate(order.orderedAt || order.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left: Items & Timeline */}
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
              <div className="border-b border-slate-100 bg-slate-50/60 px-5 py-4 font-semibold text-slate-700">
                รายการสินค้า ({num(order.items.length)})
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3">สินค้า</th>
                      <th className="px-4 py-3 text-right">จำนวน</th>
                      <th className="px-4 py-3 text-right">ราคา/หน่วย</th>
                      <th className="px-4 py-3 text-right">รวม</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.items.map((item, idx) => (
                      <tr key={`${item.variant_id}-${idx}`}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">
                            {item.product_name ? `${item.product_name} - ${item.variant_name}` : item.variant_name}
                          </div>
                          <div className="text-xs text-slate-400">{item.variant_id}</div>
                        </td>
                        <td className="px-4 py-3 text-right">{num(item.quantity)}</td>
                        <td className="px-4 py-3 text-right">{thb(item.unitPrice)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800">{thb(item.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="mb-4 font-semibold text-slate-700">ไทม์ไลน์ออเดอร์</div>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-center justify-between">
                  <span>สร้างออเดอร์</span>
                  <span className="font-medium text-slate-700">{fmtDate(order.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>ยืนยัน/อัปเดตล่าสุด</span>
                  <span className="font-medium text-slate-700">{fmtDate(order.updatedAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>จัดส่งแล้ว</span>
                  <span className="font-medium text-slate-700">{fmtDate(order.shippedAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>ส่งถึงแล้ว</span>
                  <span className="font-medium text-slate-700">{fmtDate(order.deliveredAt)}</span>
                </div>
              </div>
            </div>

            {order.notes && (
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div className="mb-2 font-semibold text-slate-700">หมายเหตุ</div>
                <p className="text-sm text-slate-600 whitespace-pre-wrap">{order.notes}</p>
              </div>
            )}
          </div>

          {/* Right: Summary & Clinic */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="mb-4 font-semibold text-slate-700">สรุปยอด</div>
              <div className="space-y-2 text-sm text-slate-600">
                <div className="flex items-center justify-between">
                  <span>รวมสินค้า</span>
                  <span className="font-medium">{thb(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>ส่วนลด</span>
                  <span className="font-medium text-rose-600">-{thb(discount)}</span>
                </div>
                <div className="flex items-center justify-between text-base font-semibold text-slate-900">
                  <span>ยอดสุทธิ</span>
                  <span className="text-emerald-600">{thb(total)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>ยอดที่ชำระ</span>
                  <span className="font-medium">{thb(order.paidAmount || 0)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="mb-4 font-semibold text-slate-700">ข้อมูลคลินิก</div>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="font-medium text-slate-800">{order.clinicName}</div>
                {clinic?.address && (
                  <div className="flex items-start gap-2">
                    <MapPin size={14} className="text-slate-400 mt-0.5" />
                    <span>{clinic.address}</span>
                  </div>
                )}
                {clinic?.phone && (
                  <div className="flex items-center gap-2">
                    <Phone size={14} className="text-slate-400" />
                    <span>{clinic.phone}</span>
                  </div>
                )}
                {clinic?.email && (
                  <div className="flex items-center gap-2">
                    <Mail size={14} className="text-slate-400" />
                    <span>{clinic.email}</span>
                  </div>
                )}
                {clinic?.contactPerson && (
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-slate-400" />
                    <span>{clinic.contactPerson}</span>
                  </div>
                )}
                {clinic?.id && (
                  <Link href={`/clinics/${clinic.id}`} className="text-blue-600 hover:underline text-xs">
                    ดูรายละเอียดคลินิก
                  </Link>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="mb-4 font-semibold text-slate-700">การจัดส่ง & ชำระเงิน</div>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-center justify-between">
                  <span>สถานะชำระเงิน</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${getPaymentStatusColor(order.paymentStatus)}`}>
                    {getPaymentStatusLabel(order.paymentStatus)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>สถานะออเดอร์</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${getOrderStatusColor(order.status)}`}>
                    {getOrderStatusLabel(order.status)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>คลังสินค้า</span>
                  <span className="font-medium text-slate-700">{order.warehouseId || "-"}</span>
                </div>
                {order.trackingNumber && (
                  <div className="flex items-center gap-2 text-sm">
                    <CreditCard size={14} className="text-slate-400" />
                    <span>Tracking: {order.trackingNumber}</span>
                  </div>
                )}
                {order.shippingAddress && (
                  <div className="text-xs text-slate-500">ที่อยู่จัดส่ง: {order.shippingAddress}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
