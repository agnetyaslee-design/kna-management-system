"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { doc, getDoc, collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { ArrowLeft, MapPin, Phone, Mail, User, StickyNote, Box, TrendingUp, Calendar, Clock, CreditCard } from 'lucide-react';
import Link from 'next/link';

// Types
import type { Clinic } from "@/lib/clinicService";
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

export default function ClinicDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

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
    const q = query(
      collection(db, COL.orders),
      where("clinicId", "==", id)
    );
    const unsubOrders = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));
      // Client-side sort
      data.sort((a, b) => {
        const tA = a.createdAt?.toMillis?.() || 0;
        const tB = b.createdAt?.toMillis?.() || 0;
        return tB - tA;
      });
      setOrders(data);
    });

    return () => {
      unsubClinic();
      unsubOrders();
    };
  }, [id]);

  if (loading) {
    return (
      <AppLayout>
        <div className="h-screen flex items-center justify-center text-slate-500">
          กำลังโหลดข้อมูล...
        </div>
      </AppLayout>
    );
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
  const completedOrders = orders.filter(o => o.status === 'delivered' || o.status === 'completed' || o.status === 'shipped').length;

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

            <div className="flex gap-3">
              <Link href={`/sales/orders/new?clinicId=${clinic.id}`} target='_blank'>
                <button className="px-4 py-2 bg-blue-600 text-white rounded-xl font-medium shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all flex items-center gap-2">
                  <Box size={18} /> + เปิดออเดอร์
                </button>
              </Link>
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
                <p className="text-slate-600 leading-relaxed">{clinic.address}</p>
                <p className="text-slate-500 text-sm mt-2">{clinic.province} • {clinic.region}</p>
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

          {/* Right Column: Orders */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden min-h-[500px]">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <div className="font-bold text-slate-700 flex items-center gap-2">
                  <Box size={18} /> ประวัติการสั่งซื้อ ({orders.length})
                </div>
                <Link href={`/sales/orders/new?clinicId=${clinic.id}`} target='_blank' className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition-colors">
                  + สร้างออเดอร์
                </Link>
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
                                {order.items.length} รายการ: {order.items.map(i => i.productName).join(', ')}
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
          </div>
        </div>
      </div>
    </AppLayout>
  );
}