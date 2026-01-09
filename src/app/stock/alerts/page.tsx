"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import {
    type Product,
    type StockCurrent,
} from "@/lib/stockService";
import {
    ArrowLeft,
    AlertTriangle,
    Package,
    TrendingDown,
    ShoppingCart,
} from "lucide-react";

type Severity = "critical" | "warning" | "low";

function num(n: number) {
    return new Intl.NumberFormat("th-TH").format(n || 0);
}

export default function AlertsPage() {
    const { user, loading } = useAuth();
    const [products, setProducts] = useState<Product[]>([]);
    const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);

    useEffect(() => {
        if (!user) return;

        const unsubProducts = onSnapshot(
            query(collection(db, COL.products), orderBy("name")),
            (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
        );

        const unsubStock = onSnapshot(
            collection(db, COL.stockCurrent),
            (snap) => setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)))
        );

        return () => {
            unsubProducts();
            unsubStock();
        };
    }, [user]);

    const stockByProduct = useMemo(() => {
        const totals: Record<string, number> = {};
        for (const row of stockCurrent) {
            if (row.productId) {
                totals[row.productId] = (totals[row.productId] ?? 0) + (row.quantity || 0);
            }
        }
        return totals;
    }, [stockCurrent]);

    const lowStockProducts = useMemo(() => {
        return products
            .filter((p) => {
                if (!p.minStock || p.minStock <= 0) return false;
                const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
                return qty <= p.minStock;
            })
            .map((p) => {
                const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
                const severity: Severity = qty === 0 ? "critical" : qty < p.minStock! / 2 ? "warning" : "low";
                return { ...p, currentStock: qty, severity };
            })
            .sort((a, b) => {
                const order: Record<Severity, number> = { critical: 0, warning: 1, low: 2 };
                return order[a.severity] - order[b.severity];
            });
    }, [products, stockByProduct]);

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
                <div className="flex items-center gap-4">
                    <Link href="/stock">
                        <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                            <ArrowLeft size={20} className="text-slate-600" />
                        </button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                            <AlertTriangle className="text-rose-600" /> แจ้งเตือนสต็อกต่ำ
                        </h1>
                        <p className="text-slate-500 text-sm mt-1">
                            {lowStockProducts.length} รายการต้องสั่งซื้อเพิ่ม
                        </p>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5">
                        <div className="flex items-center gap-3">
                            <div className="bg-rose-100 text-rose-600 p-3 rounded-xl">
                                <AlertTriangle size={24} />
                            </div>
                            <div>
                                <div className="text-sm text-rose-600">สินค้าหมด</div>
                                <div className="text-2xl font-bold text-rose-700">
                                    {lowStockProducts.filter((p) => p.severity === "critical").length}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
                        <div className="flex items-center gap-3">
                            <div className="bg-amber-100 text-amber-600 p-3 rounded-xl">
                                <TrendingDown size={24} />
                            </div>
                            <div>
                                <div className="text-sm text-amber-600">ใกล้หมด</div>
                                <div className="text-2xl font-bold text-amber-700">
                                    {lowStockProducts.filter((p) => p.severity === "warning").length}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-5">
                        <div className="flex items-center gap-3">
                            <div className="bg-yellow-100 text-yellow-600 p-3 rounded-xl">
                                <Package size={24} />
                            </div>
                            <div>
                                <div className="text-sm text-yellow-600">ต่ำกว่าเกณฑ์</div>
                                <div className="text-2xl font-bold text-yellow-700">
                                    {lowStockProducts.filter((p) => p.severity === "low").length}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Low Stock List */}
                {lowStockProducts.length > 0 ? (
                    <div className="space-y-3">
                        {lowStockProducts.map((product) => (
                            <div
                                key={product.id}
                                className={`bg-white rounded-2xl border p-5 shadow-sm ${product.severity === "critical"
                                    ? "border-rose-300 bg-rose-50/50"
                                    : product.severity === "warning"
                                        ? "border-amber-300 bg-amber-50/50"
                                        : "border-yellow-300 bg-yellow-50/50"
                                    }`}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className={`p-3 rounded-xl ${product.severity === "critical"
                                            ? "bg-rose-100 text-rose-600"
                                            : product.severity === "warning"
                                                ? "bg-amber-100 text-amber-600"
                                                : "bg-yellow-100 text-yellow-600"
                                            }`}>
                                            {product.severity === "critical" ? (
                                                <AlertTriangle size={24} />
                                            ) : (
                                                <TrendingDown size={24} />
                                            )}
                                        </div>
                                        <div>
                                            <div className="font-mono text-xs text-slate-400">{product.code}</div>
                                            <h3 className="font-bold text-slate-800">{product.name}</h3>
                                            <div className="text-sm text-slate-500">{product.category || "ไม่มีหมวดหมู่"}</div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-6">
                                        <div className="text-center">
                                            <div className="text-xs text-slate-400">คงเหลือ</div>
                                            <div className={`text-xl font-bold ${product.severity === "critical" ? "text-rose-600" :
                                                product.severity === "warning" ? "text-amber-600" : "text-yellow-600"
                                                }`}>
                                                {num(product.currentStock)}
                                            </div>
                                        </div>

                                        <div className="text-center">
                                            <div className="text-xs text-slate-400">เกณฑ์ต่ำสุด</div>
                                            <div className="text-xl font-bold text-slate-600">
                                                {num(product.minStock || 0)}
                                            </div>
                                        </div>

                                        <div className="text-center">
                                            <div className="text-xs text-slate-400">ต้องสั่งเพิ่ม</div>
                                            <div className="text-xl font-bold text-blue-600">
                                                {num((product.minStock || 0) - product.currentStock)}
                                            </div>
                                        </div>

                                        <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 shadow-lg shadow-blue-200">
                                            <ShoppingCart size={16} /> สั่งซื้อ
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-slate-100">
                        <div className="text-6xl mb-4">✅</div>
                        <h3 className="text-lg font-bold text-slate-700 mb-2">สต็อกปกติ</h3>
                        <p className="text-slate-500 text-sm">
                            ไม่มีสินค้าที่ต่ำกว่าเกณฑ์ที่กำหนด
                        </p>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
