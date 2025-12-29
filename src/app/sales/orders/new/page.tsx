"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { createOrder, type OrderItem } from "@/lib/orderService";
import { type Product, type Warehouse, type StockCurrent } from "@/lib/stockService";
import {
    ArrowLeft,
    Plus,
    Minus,
    Trash2,
    Search,
    ShoppingCart,
    CheckCircle,
    Building2,
} from "lucide-react";

const thb = (n: number) => new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);

type Clinic = {
    id: string;
    name: string;
    address?: string;
};

export default function NewOrderPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [products, setProducts] = useState<Product[]>([]);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
    const [clinics, setClinics] = useState<Clinic[]>([]);
    const [cart, setCart] = useState<OrderItem[]>([]);
    const [searchProduct, setSearchProduct] = useState("");
    const [searchClinic, setSearchClinic] = useState("");
    const [selectedClinic, setSelectedClinic] = useState<Clinic | null>(null);
    const [selectedWarehouse, setSelectedWarehouse] = useState("");
    const [discount, setDiscount] = useState("0");
    const [notes, setNotes] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

    useEffect(() => {
        if (!user) return;

        const unsubProducts = onSnapshot(
            query(collection(db, COL.products), orderBy("name")),
            (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
        );

        const unsubWarehouses = onSnapshot(
            query(collection(db, COL.warehouses), orderBy("name")),
            (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
        );

        const unsubStock = onSnapshot(
            collection(db, COL.stockCurrent),
            (snap) => setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)))
        );

        const unsubClinics = onSnapshot(
            query(collection(db, COL.clinics), orderBy("name")),
            (snap) => setClinics(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Clinic)))
        );

        return () => {
            unsubProducts();
            unsubWarehouses();
            unsubStock();
            unsubClinics();
        };
    }, [user]);

    const stockByWarehouse = useMemo(() => {
        const result: Record<string, Record<string, number>> = {};
        for (const s of stockCurrent) {
            if (!result[s.warehouseId]) result[s.warehouseId] = {};
            result[s.warehouseId][s.productId] = (result[s.warehouseId][s.productId] || 0) + (s.quantity || 0);
        }
        return result;
    }, [stockCurrent]);

    const filteredProducts = useMemo(() => {
        if (!searchProduct) return products.slice(0, 20);
        return products.filter(p =>
            p.name.toLowerCase().includes(searchProduct.toLowerCase()) ||
            p.code.toLowerCase().includes(searchProduct.toLowerCase())
        );
    }, [products, searchProduct]);

    const filteredClinics = useMemo(() => {
        if (!searchClinic) return clinics.slice(0, 10);
        return clinics.filter(c =>
            c.name.toLowerCase().includes(searchClinic.toLowerCase())
        );
    }, [clinics, searchClinic]);

    const cartTotal = useMemo(() => {
        const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
        const discountAmount = Number(discount) || 0;
        return { subtotal, discount: discountAmount, total: subtotal - discountAmount };
    }, [cart, discount]);

    const addToCart = (product: Product) => {
        const existing = cart.find(item => item.productId === product.id);
        if (existing) {
            setCart(cart.map(item =>
                item.productId === product.id
                    ? { ...item, quantity: item.quantity + 1, total: (item.quantity + 1) * item.unitPrice }
                    : item
            ));
        } else {
            setCart([...cart, {
                productId: product.id,
                productName: product.name,
                quantity: 1,
                unitPrice: product.costPrice || 0,
                total: product.costPrice || 0,
            }]);
        }
    };

    const updateQuantity = (productId: string, delta: number) => {
        setCart(cart.map(item => {
            if (item.productId === productId) {
                const newQty = Math.max(1, item.quantity + delta);
                return { ...item, quantity: newQty, total: newQty * item.unitPrice };
            }
            return item;
        }));
    };

    const removeFromCart = (productId: string) => {
        setCart(cart.filter(item => item.productId !== productId));
    };

    const handleSubmit = async () => {
        if (!user) return;
        if (!selectedClinic) {
            setNotice({ type: "error", text: "กรุณาเลือกคลินิก" });
            return;
        }
        if (!selectedWarehouse) {
            setNotice({ type: "error", text: "กรุณาเลือกคลัง" });
            return;
        }
        if (cart.length === 0) {
            setNotice({ type: "error", text: "กรุณาเพิ่มสินค้า" });
            return;
        }

        setSubmitting(true);
        setNotice(null);

        try {
            const result = await createOrder({
                clinicId: selectedClinic.id,
                clinicName: selectedClinic.name,
                items: cart,
                discount: Number(discount) || 0,
                warehouseId: selectedWarehouse,
                salesRepId: user.uid,
                salesRepName: user.displayName || user.email || "",
                notes,
                user,
            });

            setNotice({ type: "success", text: `สร้างออเดอร์ ${result.orderNumber} สำเร็จ!` });
            setTimeout(() => router.push("/sales/orders"), 1500);
        } catch (e: any) {
            setNotice({ type: "error", text: e?.message || "สร้างออเดอร์ไม่สำเร็จ" });
        } finally {
            setSubmitting(false);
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
                <div className="flex items-center gap-4">
                    <Link href="/sales/orders">
                        <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                            <ArrowLeft size={20} className="text-slate-600" />
                        </button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                            <ShoppingCart className="text-emerald-600" /> สร้างออเดอร์ใหม่
                        </h1>
                        <p className="text-slate-500 text-sm mt-1">เพิ่มรายการสินค้าและเลือกคลินิก</p>
                    </div>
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

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left: Product Selection */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Clinic Selection */}
                        <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <Building2 className="text-blue-600" /> เลือกคลินิก
                            </h3>

                            {selectedClinic ? (
                                <div className="flex items-center justify-between bg-blue-50 rounded-xl p-4">
                                    <div>
                                        <div className="font-bold text-blue-800">{selectedClinic.name}</div>
                                        {selectedClinic.address && (
                                            <div className="text-sm text-blue-600">{selectedClinic.address}</div>
                                        )}
                                    </div>
                                    <button
                                        onClick={() => setSelectedClinic(null)}
                                        className="text-blue-600 hover:text-blue-800"
                                    >
                                        เปลี่ยน
                                    </button>
                                </div>
                            ) : (
                                <div>
                                    <div className="relative mb-3">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                        <input
                                            type="text"
                                            placeholder="ค้นหาคลินิก..."
                                            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl"
                                            value={searchClinic}
                                            onChange={(e) => setSearchClinic(e.target.value)}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                                        {filteredClinics.map((clinic) => (
                                            <button
                                                key={clinic.id}
                                                onClick={() => setSelectedClinic(clinic)}
                                                className="text-left p-3 bg-slate-50 rounded-xl hover:bg-blue-50 transition-colors"
                                            >
                                                <div className="font-medium text-slate-800">{clinic.name}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Warehouse & Products */}
                        <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-slate-800">เลือกสินค้า</h3>
                                <select
                                    className="px-4 py-2 border border-slate-200 rounded-xl"
                                    value={selectedWarehouse}
                                    onChange={(e) => setSelectedWarehouse(e.target.value)}
                                >
                                    <option value="">-- เลือกคลัง --</option>
                                    {warehouses.map((w) => (
                                        <option key={w.id} value={w.id}>{w.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="relative mb-4">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                <input
                                    type="text"
                                    placeholder="ค้นหาสินค้า..."
                                    className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl"
                                    value={searchProduct}
                                    onChange={(e) => setSearchProduct(e.target.value)}
                                />
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-64 overflow-y-auto">
                                {filteredProducts.map((product) => {
                                    const stock = selectedWarehouse
                                        ? stockByWarehouse[selectedWarehouse]?.[product.id] || 0
                                        : 0;
                                    const inCart = cart.find(item => item.productId === product.id);

                                    return (
                                        <button
                                            key={product.id}
                                            onClick={() => addToCart(product)}
                                            disabled={!selectedWarehouse || stock <= 0}
                                            className={`text-left p-3 rounded-xl border transition-all ${inCart
                                                    ? "border-emerald-300 bg-emerald-50"
                                                    : stock > 0
                                                        ? "border-slate-200 hover:border-blue-300 hover:bg-blue-50"
                                                        : "border-slate-100 bg-slate-50 opacity-50 cursor-not-allowed"
                                                }`}
                                        >
                                            <div className="font-medium text-slate-800 text-sm truncate">{product.name}</div>
                                            <div className="text-xs text-slate-400">{product.code}</div>
                                            <div className="flex justify-between items-center mt-2">
                                                <span className="font-bold text-blue-600">{thb(product.costPrice || 0)}</span>
                                                <span className={`text-xs ${stock > 0 ? "text-slate-400" : "text-rose-500"}`}>
                                                    {selectedWarehouse ? `${stock} ชิ้น` : "-"}
                                                </span>
                                            </div>
                                            {inCart && (
                                                <div className="mt-2 bg-emerald-100 text-emerald-700 text-xs font-medium rounded-full px-2 py-0.5 text-center">
                                                    ในตะกร้า: {inCart.quantity}
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Right: Cart */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm h-fit sticky top-6">
                        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <ShoppingCart className="text-emerald-600" />
                            ตะกร้า ({cart.length})
                        </h3>

                        {cart.length > 0 ? (
                            <div className="space-y-3 max-h-64 overflow-y-auto mb-4">
                                {cart.map((item) => (
                                    <div key={item.productId} className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="font-medium text-slate-800 text-sm truncate">{item.productName}</div>
                                            <div className="text-xs text-slate-400">{thb(item.unitPrice)}/ชิ้น</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => updateQuantity(item.productId, -1)}
                                                className="p-1 bg-slate-200 rounded-lg hover:bg-slate-300"
                                            >
                                                <Minus size={14} />
                                            </button>
                                            <span className="w-8 text-center font-bold">{item.quantity}</span>
                                            <button
                                                onClick={() => updateQuantity(item.productId, 1)}
                                                className="p-1 bg-slate-200 rounded-lg hover:bg-slate-300"
                                            >
                                                <Plus size={14} />
                                            </button>
                                            <button
                                                onClick={() => removeFromCart(item.productId)}
                                                className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg ml-2"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-slate-400">
                                ยังไม่มีสินค้าในตะกร้า
                            </div>
                        )}

                        {/* Discount */}
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-slate-700 mb-1">ส่วนลด (บาท)</label>
                            <input
                                type="number"
                                className="w-full px-4 py-2 border border-slate-200 rounded-xl"
                                value={discount}
                                onChange={(e) => setDiscount(e.target.value)}
                            />
                        </div>

                        {/* Notes */}
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-slate-700 mb-1">หมายเหตุ</label>
                            <textarea
                                className="w-full px-4 py-2 border border-slate-200 rounded-xl resize-none"
                                rows={2}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                            />
                        </div>

                        {/* Summary */}
                        <div className="border-t pt-4 space-y-2 mb-4">
                            <div className="flex justify-between text-slate-600">
                                <span>ยอดรวม</span>
                                <span>{thb(cartTotal.subtotal)}</span>
                            </div>
                            {cartTotal.discount > 0 && (
                                <div className="flex justify-between text-rose-600">
                                    <span>ส่วนลด</span>
                                    <span>-{thb(cartTotal.discount)}</span>
                                </div>
                            )}
                            <div className="flex justify-between text-lg font-bold text-slate-800">
                                <span>สุทธิ</span>
                                <span className="text-emerald-600">{thb(cartTotal.total)}</span>
                            </div>
                        </div>

                        {/* Submit */}
                        <button
                            onClick={handleSubmit}
                            disabled={submitting || cart.length === 0 || !selectedClinic || !selectedWarehouse}
                            className="w-full py-4 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-emerald-200"
                        >
                            {submitting ? (
                                "กำลังบันทึก..."
                            ) : (
                                <>
                                    <CheckCircle size={20} /> ยืนยันออเดอร์
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
