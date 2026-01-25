"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, orderBy, where, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import {
    type Order,
    type OrderStatus,
    type PaymentStatus,
    getOrderStatusColor,
    getOrderStatusLabel,
    getPaymentStatusColor,
    getPaymentStatusLabel,
    updateOrderStatus,
} from "@/lib/orderService";
import {
    ArrowLeft,
    Search,
    Filter,
    ShoppingCart,
    Eye,
    Package,
    Truck,
    CheckCircle,
    Clock,
    X,
    Plus,
} from "lucide-react";

const thb = (n: number) => new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);

function fmtDate(ts: any) {
    if (!ts) return "-";
    try {
        const d: Date = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
        return d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
    } catch {
        return "-";
    }
}

const STATUS_OPTIONS: { value: string; label: string; icon: any; color: string }[] = [
    { value: "all", label: "ทั้งหมด", icon: ShoppingCart, color: "bg-slate-100 text-slate-600" },
    { value: "pending", label: "รอยืนยัน", icon: Clock, color: "bg-yellow-100 text-yellow-600" },
    { value: "confirmed", label: "ยืนยันแล้ว", icon: CheckCircle, color: "bg-blue-100 text-blue-600" },
    { value: "processing", label: "กำลังจัดเตรียม", icon: Package, color: "bg-purple-100 text-purple-600" },
    { value: "shipped", label: "จัดส่งแล้ว", icon: Truck, color: "bg-indigo-100 text-indigo-600" },
    { value: "delivered", label: "ส่งถึงแล้ว", icon: CheckCircle, color: "bg-green-100 text-green-600" },
];

export default function OrdersPage() {
    const { user, loading } = useAuth();
    const { can, loading: permissionsLoading } = usePermissions();
    const [orders, setOrders] = useState<Order[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [paymentFilter, setPaymentFilter] = useState("all");
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

    useEffect(() => {
        if (!user) return;
        if (!can("orders", "read")) {
            setOrders([]);
            return;
        }

        const q = query(
            collection(db, COL.orders),
            orderBy("createdAt", "desc")
        );

        const unsub = onSnapshot(q, (snap) => {
            const allOrders = snap.docs.map(d => ({ id: d.id, ...d.data() } as Order));
            setOrders(allOrders);
        });

        return () => unsub();
    }, [user, can]);

    const filteredOrders = useMemo(() => {
        return orders.filter((o) => {
            const matchSearch = !searchQuery ||
                o.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
                o.clinicName.toLowerCase().includes(searchQuery.toLowerCase());
            const matchStatus = statusFilter === "all" || o.status === statusFilter;
            const matchPayment = paymentFilter === "all" || o.paymentStatus === paymentFilter;
            return matchSearch && matchStatus && matchPayment;
        });
    }, [orders, searchQuery, statusFilter, paymentFilter]);

    const stats = useMemo(() => ({
        total: orders.length,
        pending: orders.filter(o => o.status === "pending").length,
        processing: orders.filter(o => ["confirmed", "processing"].includes(o.status)).length,
        shipped: orders.filter(o => o.status === "shipped").length,
        delivered: orders.filter(o => o.status === "delivered").length,
        unpaid: orders.filter(o => o.paymentStatus === "unpaid").length,
    }), [orders]);

    const canEditStatus = can("orders", "update");

    const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
        if (!canEditStatus) return;
        try {
            await updateOrderStatus(orderId, newStatus);
        } catch (e: any) {
            alert(e?.message || "อัปเดตไม่สำเร็จ");
        }
    };

    if (loading || permissionsLoading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-sm text-slate-600">กำลังโหลด...</div>
            </div>
        );
    }

    if (!can("orders", "read")) {
        return <AccessDenied message="Access denied" />;
    }

    return (
        <AppLayout>
            <div className="space-y-6 pb-10">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link href="/sales">
                            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                                <ArrowLeft size={20} className="text-slate-600" />
                            </button>
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                                <ShoppingCart className="text-blue-600" /> ออเดอร์ทั้งหมด
                            </h1>
                            <p className="text-slate-500 text-sm mt-1">{orders.length} ออเดอร์</p>
                        </div>
                    </div>

                    {can("orders", "create") && (
                        <Link href="/sales/orders/new">
                            <button className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-emerald-200 hover:bg-emerald-700">
                                <Plus size={18} /> สร้างออเดอร์
                            </button>
                        </Link>
                    )}
                </div>

                {/* Status Tabs */}
                <div className="flex flex-wrap gap-2">
                    {STATUS_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const count = opt.value === "all" ? stats.total :
                            opt.value === "pending" ? stats.pending :
                                opt.value === "processing" ? stats.processing :
                                    opt.value === "shipped" ? stats.shipped :
                                        opt.value === "delivered" ? stats.delivered : 0;

                        return (
                            <button
                                key={opt.value}
                                onClick={() => setStatusFilter(opt.value)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${statusFilter === opt.value
                                        ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                                    }`}
                            >
                                <Icon size={16} />
                                {opt.label}
                                <span className={`px-2 py-0.5 rounded-full text-xs ${statusFilter === opt.value ? "bg-white/20" : "bg-slate-100"
                                    }`}>
                                    {count}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {/* Filters */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-wrap gap-4">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="ค้นหาเลขออเดอร์ หรือชื่อคลินิก..."
                            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <select
                        className="px-4 py-2 border border-slate-200 rounded-xl"
                        value={paymentFilter}
                        onChange={(e) => setPaymentFilter(e.target.value)}
                    >
                        <option value="all">ทุกสถานะชำระ</option>
                        <option value="unpaid">ยังไม่ชำระ</option>
                        <option value="partial">ชำระบางส่วน</option>
                        <option value="paid">ชำระแล้ว</option>
                    </select>
                </div>

                {/* Orders Table */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b">
                                <tr>
                                    <th className="py-4 px-4">เลขออเดอร์</th>
                                    <th>คลินิก</th>
                                    <th>วันที่</th>
                                    <th className="text-right">ยอดรวม</th>
                                    <th className="text-center">สถานะ</th>
                                    <th className="text-center">ชำระเงิน</th>
                                    <th className="text-center">จัดการ</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredOrders.map((order) => (
                                    <tr key={order.id} className="border-b hover:bg-slate-50">
                                        <td className="py-3 px-4">
                                            <span className="font-mono font-medium text-blue-600">{order.orderNumber}</span>
                                        </td>
                                        <td>
                                            <div className="font-medium text-slate-800">{order.clinicName}</div>
                                            {order.salesRepName && (
                                                <div className="text-xs text-slate-400">Sales: {order.salesRepName}</div>
                                            )}
                                        </td>
                                        <td className="text-slate-500">{fmtDate(order.createdAt)}</td>
                                        <td className="text-right font-bold text-slate-800">{thb(order.total)}</td>
                                        <td className="text-center">
                                            {canEditStatus ? (
                                                <select
                                                    value={order.status}
                                                    onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                                                    className={`px-3 py-1 rounded-full text-xs font-medium border-0 cursor-pointer ${getOrderStatusColor(order.status)}`}
                                                >
                                                    <option value="pending">รอยืนยัน</option>
                                                    <option value="confirmed">ยืนยันแล้ว</option>
                                                    <option value="processing">กำลังจัดเตรียม</option>
                                                    <option value="shipped">จัดส่งแล้ว</option>
                                                    <option value="delivered">ส่งถึงแล้ว</option>
                                                    <option value="cancelled">ยกเลิก</option>
                                                </select>
                                            ) : (
                                                <span className={`px-3 py-1 rounded-full text-xs font-medium ${getOrderStatusColor(order.status)}`}>
                                                    {getOrderStatusLabel(order.status)}
                                                </span>
                                            )}
                                        </td>
                                        <td className="text-center">
                                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${getPaymentStatusColor(order.paymentStatus)}`}>
                                                {getPaymentStatusLabel(order.paymentStatus)}
                                            </span>
                                        </td>
                                        <td className="text-center">
                                            <button
                                                onClick={() => setSelectedOrder(order)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                                            >
                                                <Eye size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {filteredOrders.length === 0 && (
                        <div className="p-12 text-center">
                            <div className="text-4xl mb-4">📋</div>
                            <p className="text-slate-500">ไม่พบออเดอร์</p>
                        </div>
                    )}
                </div>

                {/* Order Detail Modal */}
                {selectedOrder && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                        <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden">
                            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h3 className="text-2xl font-bold">{selectedOrder.orderNumber}</h3>
                                        <p className="text-white/80 mt-1">{selectedOrder.clinicName}</p>
                                    </div>
                                    <button onClick={() => setSelectedOrder(null)} className="text-white/80 hover:text-white">
                                        <X size={24} />
                                    </button>
                                </div>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* Status */}
                                <div className="flex gap-4">
                                    <span className={`px-4 py-2 rounded-full text-sm font-medium ${getOrderStatusColor(selectedOrder.status)}`}>
                                        {getOrderStatusLabel(selectedOrder.status)}
                                    </span>
                                    <span className={`px-4 py-2 rounded-full text-sm font-medium ${getPaymentStatusColor(selectedOrder.paymentStatus)}`}>
                                        {getPaymentStatusLabel(selectedOrder.paymentStatus)}
                                    </span>
                                </div>

                                {/* Items */}
                                <div>
                                    <h4 className="font-bold text-slate-800 mb-3">รายการสินค้า</h4>
                                    <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                                        {selectedOrder.items.map((item, idx) => (
                                            <div key={idx} className="flex justify-between">
                                                <span className="text-slate-700">
                                                    {item.product_name ? `${item.product_name} - ${item.variant_name}` : item.variant_name} x {item.quantity}
                                                </span>
                                                <span className="font-medium text-slate-800">{thb(item.total)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Summary */}
                                <div className="border-t pt-4 space-y-2">
                                    <div className="flex justify-between text-slate-600">
                                        <span>ยอดรวมก่อนส่วนลด</span>
                                        <span>{thb(selectedOrder.subtotal)}</span>
                                    </div>
                                    {selectedOrder.discount > 0 && (
                                        <div className="flex justify-between text-rose-600">
                                            <span>ส่วนลด</span>
                                            <span>-{thb(selectedOrder.discount)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-lg font-bold text-slate-800">
                                        <span>ยอดรวมสุทธิ</span>
                                        <span className="text-emerald-600">{thb(selectedOrder.total)}</span>
                                    </div>
                                </div>

                                {/* Info */}
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <div className="text-slate-400">Sales Rep</div>
                                        <div className="font-medium text-slate-800">{selectedOrder.salesRepName || "-"}</div>
                                    </div>
                                    <div>
                                        <div className="text-slate-400">วันที่สั่ง</div>
                                        <div className="font-medium text-slate-800">{fmtDate(selectedOrder.createdAt)}</div>
                                    </div>
                                    {selectedOrder.trackingNumber && (
                                        <div className="col-span-2">
                                            <div className="text-slate-400">เลขพัสดุ</div>
                                            <div className="font-medium text-slate-800">{selectedOrder.trackingNumber}</div>
                                        </div>
                                    )}
                                    {selectedOrder.notes && (
                                        <div className="col-span-2">
                                            <div className="text-slate-400">หมายเหตุ</div>
                                            <div className="font-medium text-slate-800">{selectedOrder.notes}</div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
