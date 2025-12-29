"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import {
    addWarehouse,
    type Warehouse,
    type StockCurrent,
    type Product,
} from "@/lib/stockService";
import {
    ArrowLeft,
    Plus,
    X,
    Warehouse as WarehouseIcon,
    MapPin,
    Package,
} from "lucide-react";

function thb(n: number) {
    return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
    return new Intl.NumberFormat("th-TH").format(n || 0);
}

export default function WarehousesPage() {
    const { user, loading } = useAuth();
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [form, setForm] = useState({ name: "", location: "" });

    useEffect(() => {
        if (!user) return;

        const unsubWarehouses = onSnapshot(
            query(collection(db, COL.warehouses), orderBy("name")),
            (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
        );

        const unsubProducts = onSnapshot(
            query(collection(db, COL.products), orderBy("name")),
            (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
        );

        const unsubStock = onSnapshot(
            collection(db, COL.stockCurrent),
            (snap) => setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)))
        );

        return () => {
            unsubWarehouses();
            unsubProducts();
            unsubStock();
        };
    }, [user]);

    const warehouseStats = useMemo(() => {
        const stats: Record<string, { totalItems: number; totalValue: number; productCount: number }> = {};

        for (const wh of warehouses) {
            const whStock = stockCurrent.filter((s) => s.warehouseId === wh.id);
            let totalItems = 0;
            let totalValue = 0;
            let productCount = 0;

            for (const s of whStock) {
                const product = products.find((p) => p.id === s.productId || p.code === s.productId);
                if (s.quantity > 0) {
                    totalItems += s.quantity;
                    productCount++;
                    if (product) {
                        totalValue += s.quantity * (product.costPrice || 0);
                    }
                }
            }

            stats[wh.id] = { totalItems, totalValue, productCount };
        }

        return stats;
    }, [warehouses, stockCurrent, products]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setNotice(null);

        try {
            await addWarehouse({ name: form.name, location: form.location });
            setNotice({ type: "success", text: "เพิ่มคลังเรียบร้อย" });
            setShowModal(false);
            setForm({ name: "", location: "" });
        } catch (e: any) {
            setNotice({ type: "error", text: e?.message || "เกิดข้อผิดพลาด" });
        }
    };

    if (loading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-sm text-slate-600">กำลังโหลด...</div>
            </div>
        );
    }

    return (
        <AppLayout>
            <div className="space-y-6 pb-10">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link href="/stock">
                            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                                <ArrowLeft size={20} className="text-slate-600" />
                            </button>
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                                <WarehouseIcon className="text-purple-600" /> จัดการคลังสินค้า
                            </h1>
                            <p className="text-slate-500 text-sm mt-1">{warehouses.length} คลัง</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-purple-200 hover:bg-purple-700"
                    >
                        <Plus size={18} /> เพิ่มคลัง
                    </button>
                </div>

                {/* Notice */}
                {notice && (
                    <div className={`rounded-xl border p-4 text-sm ${notice.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}>
                        {notice.text}
                    </div>
                )}

                {/* Warehouses Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {warehouses.map((wh) => {
                        const stats = warehouseStats[wh.id] || { totalItems: 0, totalValue: 0, productCount: 0 };

                        return (
                            <div
                                key={wh.id}
                                className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg transition-all overflow-hidden"
                            >
                                <div className="h-24 bg-gradient-to-r from-purple-500 to-indigo-600 p-5 flex items-end">
                                    <div className="bg-white/20 backdrop-blur-sm rounded-xl p-3">
                                        <WarehouseIcon className="text-white" size={24} />
                                    </div>
                                </div>

                                <div className="p-5">
                                    <h3 className="font-bold text-lg text-slate-800">{wh.name}</h3>
                                    {wh.location && (
                                        <div className="flex items-center gap-1 text-sm text-slate-500 mt-1">
                                            <MapPin size={14} /> {wh.location}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-3 gap-3 mt-4">
                                        <div className="bg-slate-50 rounded-xl p-3 text-center">
                                            <div className="text-lg font-bold text-slate-800">{num(stats.productCount)}</div>
                                            <div className="text-xs text-slate-500">สินค้า</div>
                                        </div>
                                        <div className="bg-slate-50 rounded-xl p-3 text-center">
                                            <div className="text-lg font-bold text-slate-800">{num(stats.totalItems)}</div>
                                            <div className="text-xs text-slate-500">ชิ้น</div>
                                        </div>
                                        <div className="bg-emerald-50 rounded-xl p-3 text-center">
                                            <div className="text-lg font-bold text-emerald-600">{thb(stats.totalValue)}</div>
                                            <div className="text-xs text-emerald-600">มูลค่า</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {warehouses.length === 0 && (
                    <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-slate-100">
                        <div className="text-6xl mb-4">🏭</div>
                        <h3 className="text-lg font-bold text-slate-700 mb-2">ยังไม่มีคลังสินค้า</h3>
                        <p className="text-slate-500 text-sm">สร้างคลังแรกเพื่อเริ่มจัดการสต็อก</p>
                    </div>
                )}

                {/* Modal */}
                {showModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold text-slate-800">เพิ่มคลังใหม่</h3>
                                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อคลัง</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        placeholder="คลังหลัก"
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">ที่ตั้ง</label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        placeholder="กรุงเทพฯ"
                                        value={form.location}
                                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 shadow-lg shadow-purple-200"
                                >
                                    เพิ่มคลัง
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
