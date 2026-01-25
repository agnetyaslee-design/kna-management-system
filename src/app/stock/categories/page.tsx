"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import {
    addCategory,
    updateCategory,
    deleteCategory,
    type Category,
} from "@/lib/stockService";
import {
    ArrowLeft,
    Plus,
    Edit,
    Trash2,
    X,
    Tag,
    Palette,
} from "lucide-react";

const COLORS = [
    "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6",
    "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
];

export default function CategoriesPage() {
    const { user, loading } = useAuth();
    const { can, loading: permLoading } = usePermissions();
    const [categories, setCategories] = useState<Category[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [form, setForm] = useState({ name: "", description: "", color: "#3b82f6" });

    useEffect(() => {
        if (!user || !can("stock", "read")) return;

        const unsub = onSnapshot(
            query(collection(db, COL.categories), orderBy("name")),
            (snap) => setCategories(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Category)))
        );

        return () => unsub();
    }, [user, can]);

    const openAddModal = () => {
        setEditingCategory(null);
        setForm({ name: "", description: "", color: "#3b82f6" });
        setShowModal(true);
    };

    const openEditModal = (cat: Category) => {
        setEditingCategory(cat);
        setForm({
            name: cat.name,
            description: cat.description || "",
            color: cat.color || "#3b82f6",
        });
        setShowModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setNotice(null);

        try {
            if (editingCategory) {
                await updateCategory(editingCategory.id, form);
                setNotice({ type: "success", text: "อัปเดตหมวดหมู่เรียบร้อย" });
            } else {
                await addCategory(form);
                setNotice({ type: "success", text: "เพิ่มหมวดหมู่เรียบร้อย" });
            }
            setShowModal(false);
        } catch (e: any) {
            setNotice({ type: "error", text: e?.message || "เกิดข้อผิดพลาด" });
        }
    };

    const handleDelete = async (cat: Category) => {
        if (!confirm(`ต้องการลบหมวดหมู่ "${cat.name}" หรือไม่?`)) return;

        try {
            await deleteCategory(cat.id);
            setNotice({ type: "success", text: "ลบหมวดหมู่เรียบร้อย" });
        } catch (e: any) {
            setNotice({ type: "error", text: e?.message || "ลบไม่สำเร็จ" });
        }
    };

    if (loading || permLoading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-sm text-slate-600">กำลังโหลด...</div>
            </div>
        );
    }

    if (!can("stock", "read")) {
        return <AccessDenied message="Access denied" />;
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
                                <Tag className="text-indigo-600" /> หมวดหมู่สินค้า
                            </h1>
                            <p className="text-slate-500 text-sm mt-1">{categories.length} หมวดหมู่</p>
                        </div>
                    </div>

                    {can("stock", "create") && (
                        <button
                            onClick={openAddModal}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-indigo-200 hover:bg-indigo-700"
                        >
                            <Plus size={18} /> เพิ่มหมวดหมู่
                        </button>
                    )}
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

                {/* Categories Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {categories.map((cat) => (
                        <div
                            key={cat.id}
                            className="group bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all"
                        >
                            <div className="flex items-start justify-between">
                                <div
                                    className="w-12 h-12 rounded-xl flex items-center justify-center"
                                    style={{ backgroundColor: cat.color || "#3b82f6" }}
                                >
                                    <Tag className="text-white" size={24} />
                                </div>
                                {(can("stock", "update") || can("stock", "delete")) && (
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        {can("stock", "update") && (
                                            <button
                                                onClick={() => openEditModal(cat)}
                                                className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200"
                                            >
                                                <Edit size={14} />
                                            </button>
                                        )}
                                        {can("stock", "delete") && (
                                            <button
                                                onClick={() => handleDelete(cat)}
                                                className="p-2 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            <h3 className="font-bold text-slate-800 mt-4">{cat.name}</h3>
                            {cat.description && (
                                <p className="text-sm text-slate-500 mt-1 line-clamp-2">{cat.description}</p>
                            )}
                        </div>
                    ))}
                </div>

                {categories.length === 0 && (
                    <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-slate-100">
                        <div className="text-6xl mb-4">🏷️</div>
                        <h3 className="text-lg font-bold text-slate-700 mb-2">ยังไม่มีหมวดหมู่</h3>
                        <p className="text-slate-500 text-sm">สร้างหมวดหมู่เพื่อจัดกลุ่มสินค้าของคุณ</p>
                    </div>
                )}

                {/* Modal */}
                {showModal && can("stock", "create") && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold text-slate-800">
                                    {editingCategory ? "แก้ไขหมวดหมู่" : "เพิ่มหมวดหมู่ใหม่"}
                                </h3>
                                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อหมวดหมู่</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        placeholder="เช่น Skincare, Makeup"
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">คำอธิบาย (ไม่บังคับ)</label>
                                    <textarea
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200 resize-none"
                                        rows={3}
                                        placeholder="รายละเอียดเพิ่มเติม"
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                                        <Palette size={16} /> สี
                                    </label>
                                    <div className="flex flex-wrap gap-2">
                                        {COLORS.map((color) => (
                                            <button
                                                key={color}
                                                type="button"
                                                className={`w-8 h-8 rounded-full transition-all ${form.color === color ? "ring-2 ring-offset-2 ring-slate-400 scale-110" : ""
                                                    }`}
                                                style={{ backgroundColor: color }}
                                                onClick={() => setForm({ ...form, color })}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200"
                                >
                                    {editingCategory ? "บันทึกการแก้ไข" : "เพิ่มหมวดหมู่"}
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
