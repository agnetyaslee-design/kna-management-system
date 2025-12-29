"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import {
    addProduct,
    updateProduct,
    deleteProduct,
    recordStockMovement,
    type Product,
    type StockCurrent,
    type Warehouse,
} from "@/lib/stockService";
import {
    ArrowLeft,
    Plus,
    Search,
    Edit,
    Trash2,
    X,
    Package,
    AlertTriangle,
    PackagePlus,
} from "lucide-react";

function thb(n: number) {
    return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
    return new Intl.NumberFormat("th-TH").format(n || 0);
}

export default function ProductsPage() {
    const { user, loading } = useAuth();
    const [products, setProducts] = useState<Product[]>([]);
    const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [showModal, setShowModal] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

    // Stock-In Modal States
    const [showStockInModal, setShowStockInModal] = useState(false);
    const [stockInProduct, setStockInProduct] = useState<Product | null>(null);
    const [stockInForm, setStockInForm] = useState({
        warehouseId: "",
        quantity: "",
        reference: "",
        note: "",
    });

    const [form, setForm] = useState({
        code: "",
        name: "",
        category: "",
        unit: "ชิ้น",
        costPrice: "0",
        minStock: "0",
    });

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

        const unsubWarehouses = onSnapshot(
            collection(db, COL.warehouses),
            (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
        );

        return () => {
            unsubProducts();
            unsubStock();
            unsubWarehouses();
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

    const categories = useMemo(() => {
        const cats = new Set<string>();
        products.forEach((p) => p.category && cats.add(p.category));
        return Array.from(cats).sort();
    }, [products]);

    const filteredProducts = useMemo(() => {
        return products.filter((p) => {
            const matchSearch = !searchQuery ||
                p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                p.code.toLowerCase().includes(searchQuery.toLowerCase());
            const matchCategory = categoryFilter === "all" || p.category === categoryFilter;
            return matchSearch && matchCategory;
        });
    }, [products, searchQuery, categoryFilter]);

    const openAddModal = () => {
        setEditingProduct(null);
        setForm({ code: "", name: "", category: "", unit: "ชิ้น", costPrice: "0", minStock: "0" });
        setShowModal(true);
    };

    const openEditModal = (product: Product) => {
        setEditingProduct(product);
        setForm({
            code: product.code,
            name: product.name,
            category: product.category || "",
            unit: product.unit,
            costPrice: String(product.costPrice || 0),
            minStock: String(product.minStock || 0),
        });
        setShowModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setNotice(null);

        try {
            if (editingProduct) {
                await updateProduct(editingProduct.id, {
                    name: form.name,
                    category: form.category,
                    unit: form.unit,
                    costPrice: Number(form.costPrice),
                    minStock: Number(form.minStock),
                });
                setNotice({ type: "success", text: "อัปเดตสินค้าเรียบร้อย" });
            } else {
                await addProduct({
                    code: form.code,
                    name: form.name,
                    category: form.category,
                    unit: form.unit,
                    costPrice: Number(form.costPrice),
                    minStock: Number(form.minStock),
                });
                setNotice({ type: "success", text: "เพิ่มสินค้าเรียบร้อย" });
            }
            setShowModal(false);
        } catch (e: any) {
            setNotice({ type: "error", text: e?.message || "เกิดข้อผิดพลาด" });
        }
    };

    const handleDelete = async (product: Product) => {
        if (!confirm(`ต้องการลบสินค้า "${product.name}" หรือไม่?`)) return;

        try {
            await deleteProduct(product.id);
            setNotice({ type: "success", text: "ลบสินค้าเรียบร้อย" });
        } catch (e: any) {
            setNotice({ type: "error", text: e?.message || "ลบไม่สำเร็จ" });
        }
    };

    // === Stock-In Functions ===
    const openStockInModal = (product: Product) => {
        setStockInProduct(product);
        setStockInForm({ warehouseId: warehouses[0]?.id || "", quantity: "", reference: "", note: "" });
        setShowStockInModal(true);
    };

    const handleStockInSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !stockInProduct) return;
        setNotice(null);

        try {
            await recordStockMovement({
                productId: stockInProduct.id,
                warehouseId: stockInForm.warehouseId,
                type: "IN",
                quantity: Number(stockInForm.quantity),
                reference: stockInForm.reference,
                note: stockInForm.note,
                user: user,
            });
            setNotice({ type: "success", text: `เพิ่มสต็อก ${stockInProduct.name} จำนวน ${stockInForm.quantity} ${stockInProduct.unit} สำเร็จ` });
            setShowStockInModal(false);
        } catch (e: any) {
            setNotice({ type: "error", text: e?.message || "เพิ่มสต็อกไม่สำเร็จ" });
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
                                <Package className="text-blue-600" /> จัดการสินค้า
                            </h1>
                            <p className="text-slate-500 text-sm mt-1">{products.length} รายการ</p>
                        </div>
                    </div>

                    <button
                        onClick={openAddModal}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-blue-200 hover:bg-blue-700"
                    >
                        <Plus size={18} /> เพิ่มสินค้า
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

                {/* Filters */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-wrap gap-4">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="ค้นหาสินค้า..."
                            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <select
                        className="px-4 py-2 border border-slate-200 rounded-xl"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                        <option value="all">ทุกหมวดหมู่</option>
                        {categories.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                </div>

                {/* Products Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredProducts.map((product) => {
                        const qty = stockByProduct[product.id] ?? stockByProduct[product.code] ?? 0;
                        const isLow = (product.minStock ?? 0) > 0 && qty <= (product.minStock ?? 0);

                        return (
                            <div
                                key={product.id}
                                className={`group bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all ${isLow ? "border-rose-200 bg-rose-50/50" : "border-slate-100"
                                    }`}
                            >
                                <div className="flex items-start justify-between">
                                    <div>
                                        <div className="font-mono text-xs text-slate-400">{product.code}</div>
                                        <h3 className="font-bold text-slate-800 mt-1">{product.name}</h3>
                                        <div className="text-sm text-slate-500 mt-1">
                                            {product.category || "ไม่มีหมวดหมู่"}
                                        </div>
                                    </div>
                                    {isLow && (
                                        <div className="bg-rose-100 text-rose-600 p-2 rounded-lg">
                                            <AlertTriangle size={16} />
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-2 gap-3 mt-4">
                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <div className="text-xs text-slate-400">คงเหลือ</div>
                                        <div className={`font-bold ${isLow ? "text-rose-600" : "text-slate-800"}`}>
                                            {num(qty)} {product.unit}
                                        </div>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <div className="text-xs text-slate-400">ต้นทุน</div>
                                        <div className="font-bold text-slate-800">{thb(product.costPrice || 0)}</div>
                                    </div>
                                </div>

                                <div className="flex gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                        onClick={() => openStockInModal(product)}
                                        className="flex-1 py-2 bg-emerald-50 text-emerald-600 rounded-xl text-sm font-medium hover:bg-emerald-100 flex items-center justify-center gap-2"
                                    >
                                        <PackagePlus size={14} /> เพิ่มสต็อก
                                    </button>
                                    <button
                                        onClick={() => openEditModal(product)}
                                        className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100"
                                    >
                                        <Edit size={14} />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(product)}
                                        className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {filteredProducts.length === 0 && (
                    <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-slate-100">
                        <div className="text-6xl mb-4">📦</div>
                        <h3 className="text-lg font-bold text-slate-700 mb-2">ไม่พบสินค้า</h3>
                        <p className="text-slate-500 text-sm">
                            {searchQuery || categoryFilter !== "all" ? "ลองปรับตัวกรองใหม่" : "เริ่มเพิ่มสินค้าแรกของคุณ"}
                        </p>
                    </div>
                )}

                {/* Modal */}
                {showModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold text-slate-800">
                                    {editingProduct ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
                                </h3>
                                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">รหัสสินค้า</label>
                                        <input
                                            type="text"
                                            required
                                            disabled={!!editingProduct}
                                            className="w-full px-4 py-2 rounded-xl border border-slate-200 font-mono disabled:bg-slate-100"
                                            placeholder="P-001"
                                            value={form.code}
                                            onChange={(e) => setForm({ ...form, code: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">หน่วย</label>
                                        <input
                                            type="text"
                                            required
                                            className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                            placeholder="ชิ้น"
                                            value={form.unit}
                                            onChange={(e) => setForm({ ...form, unit: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อสินค้า</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        placeholder="ชื่อสินค้า"
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">หมวดหมู่</label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        placeholder="Beauty, Skincare, etc."
                                        value={form.category}
                                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                                        list="category-list"
                                    />
                                    <datalist id="category-list">
                                        {categories.map((cat) => (
                                            <option key={cat} value={cat} />
                                        ))}
                                    </datalist>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">ต้นทุน/หน่วย</label>
                                        <input
                                            type="number"
                                            className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                            value={form.costPrice}
                                            onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">จุดเตือนสต็อกต่ำ</label>
                                        <input
                                            type="number"
                                            className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                            value={form.minStock}
                                            onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200"
                                >
                                    {editingProduct ? "บันทึกการแก้ไข" : "เพิ่มสินค้า"}
                                </button>
                            </form>
                        </div>
                    </div>
                )}

                {/* Stock-In Modal */}
                {showStockInModal && stockInProduct && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                    <PackagePlus className="text-emerald-600" size={20} />
                                    เพิ่มสต็อกสินค้า
                                </h3>
                                <button onClick={() => setShowStockInModal(false)} className="text-slate-400 hover:text-slate-600">
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Selected Product Info */}
                            <div className="bg-slate-50 rounded-xl p-4 mb-4">
                                <div className="text-xs text-slate-400 font-mono">{stockInProduct.code}</div>
                                <div className="font-bold text-slate-800">{stockInProduct.name}</div>
                                <div className="text-sm text-slate-500">{stockInProduct.category}</div>
                            </div>

                            <form onSubmit={handleStockInSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">คลังสินค้า <span className="text-rose-500">*</span></label>
                                    <select
                                        required
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        value={stockInForm.warehouseId}
                                        onChange={(e) => setStockInForm({ ...stockInForm, warehouseId: e.target.value })}
                                    >
                                        <option value="">-- เลือกคลัง --</option>
                                        {warehouses.map((w) => (
                                            <option key={w.id} value={w.id}>{w.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">จำนวนที่รับเข้า <span className="text-rose-500">*</span></label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200 text-lg font-bold"
                                        placeholder="0"
                                        value={stockInForm.quantity}
                                        onChange={(e) => setStockInForm({ ...stockInForm, quantity: e.target.value })}
                                    />
                                    <div className="text-xs text-slate-400 mt-1">หน่วย: {stockInProduct.unit}</div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">เลขอ้างอิง / ใบ PO</label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        placeholder="PO-2024-001"
                                        value={stockInForm.reference}
                                        onChange={(e) => setStockInForm({ ...stockInForm, reference: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">หมายเหตุ</label>
                                    <textarea
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200 resize-none"
                                        rows={2}
                                        placeholder="บันทึกเพิ่มเติม..."
                                        value={stockInForm.note}
                                        onChange={(e) => setStockInForm({ ...stockInForm, note: e.target.value })}
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200 flex items-center justify-center gap-2"
                                >
                                    <PackagePlus size={18} /> บันทึกการรับเข้าสต็อก
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
