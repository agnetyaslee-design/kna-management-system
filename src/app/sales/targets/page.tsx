"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/useAuth";
import { AppLayout } from "@/components/AppLayout";
import {
    ArrowLeft,
    Target,
    TrendingUp,
    Users,
    Calendar,
    Plus,
    X,
    Edit,
    CheckCircle,
} from "lucide-react";

const thb = (n: number) => new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
const num = (n: number) => new Intl.NumberFormat("th-TH").format(n || 0);

// Demo targets data
const DEMO_TARGETS = [
    { id: "1", name: "เป้าหมายรายเดือน", period: "monthly", amount: 2500000, current: 1850000, salesRepId: null },
    { id: "2", name: "Q1 2024", period: "quarterly", amount: 7500000, current: 5200000, salesRepId: null },
    { id: "3", name: "ทีม Sales A", period: "monthly", amount: 1000000, current: 750000, salesRepId: "team-a" },
    { id: "4", name: "ทีม Sales B", period: "monthly", amount: 1500000, current: 1100000, salesRepId: "team-b" },
];

type Target = typeof DEMO_TARGETS[0];

export default function TargetsPage() {
    const { user, loading } = useAuth();
    const [targets, setTargets] = useState(DEMO_TARGETS);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({
        name: "",
        period: "monthly",
        amount: "",
        salesRepId: "",
    });

    const addTarget = () => {
        if (!form.name || !form.amount) return;

        const newTarget: Target = {
            id: Date.now().toString(),
            name: form.name,
            period: form.period,
            amount: Number(form.amount),
            current: 0,
            salesRepId: form.salesRepId || null,
        };

        setTargets([...targets, newTarget]);
        setShowModal(false);
        setForm({ name: "", period: "monthly", amount: "", salesRepId: "" });
    };

    const deleteTarget = (id: string) => {
        if (!confirm("ลบเป้าหมายนี้?")) return;
        setTargets(targets.filter(t => t.id !== id));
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
                        <Link href="/sales">
                            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                                <ArrowLeft size={20} className="text-slate-600" />
                            </button>
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                                <Target className="text-blue-600" /> เป้าหมายยอดขาย
                            </h1>
                            <p className="text-slate-500 text-sm mt-1">ตั้งค่าและติดตามเป้าหมาย</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-blue-200 hover:bg-blue-700"
                    >
                        <Plus size={18} /> เพิ่มเป้าหมาย
                    </button>
                </div>

                {/* Overall Progress */}
                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white shadow-lg">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="bg-white/20 p-3 rounded-xl">
                            <Target size={28} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold">เป้าหมายรวมปัจจุบัน</h2>
                            <p className="text-white/80 text-sm">ความคืบหน้าเทียบกับเป้าหมายทั้งหมด</p>
                        </div>
                    </div>

                    {targets.length > 0 && (
                        <>
                            <div className="flex justify-between items-end mb-2">
                                <span className="text-3xl font-bold">
                                    {Math.round((targets.reduce((s, t) => s + t.current, 0) / targets.reduce((s, t) => s + t.amount, 0)) * 100)}%
                                </span>
                                <span className="text-white/80">
                                    {thb(targets.reduce((s, t) => s + t.current, 0))} / {thb(targets.reduce((s, t) => s + t.amount, 0))}
                                </span>
                            </div>
                            <div className="h-4 bg-white/20 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-white rounded-full transition-all duration-500"
                                    style={{
                                        width: `${Math.min((targets.reduce((s, t) => s + t.current, 0) / targets.reduce((s, t) => s + t.amount, 0)) * 100, 100)}%`
                                    }}
                                />
                            </div>
                        </>
                    )}
                </div>

                {/* Targets Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {targets.map((target) => {
                        const progress = target.amount > 0 ? (target.current / target.amount) * 100 : 0;
                        const isComplete = progress >= 100;

                        return (
                            <div
                                key={target.id}
                                className={`bg-white rounded-2xl border p-5 shadow-sm ${isComplete ? "border-emerald-200" : "border-slate-100"
                                    }`}
                            >
                                <div className="flex items-start justify-between mb-4">
                                    <div className={`p-2 rounded-xl ${isComplete ? "bg-emerald-100" : "bg-blue-100"
                                        }`}>
                                        {isComplete ? (
                                            <CheckCircle className="text-emerald-600" size={24} />
                                        ) : (
                                            <Target className="text-blue-600" size={24} />
                                        )}
                                    </div>
                                    <button
                                        onClick={() => deleteTarget(target.id)}
                                        className="text-slate-400 hover:text-rose-500"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <h3 className="font-bold text-slate-800">{target.name}</h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${target.period === "monthly" ? "bg-blue-100 text-blue-700" :
                                            target.period === "quarterly" ? "bg-purple-100 text-purple-700" :
                                                "bg-amber-100 text-amber-700"
                                        }`}>
                                        {target.period === "monthly" ? "รายเดือน" :
                                            target.period === "quarterly" ? "รายไตรมาส" : "รายปี"}
                                    </span>
                                    {target.salesRepId && (
                                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                                            ทีม
                                        </span>
                                    )}
                                </div>

                                <div className="mt-4">
                                    <div className="flex justify-between text-sm mb-2">
                                        <span className="text-slate-500">ความคืบหน้า</span>
                                        <span className={`font-bold ${isComplete ? "text-emerald-600" : "text-slate-800"}`}>
                                            {progress.toFixed(1)}%
                                        </span>
                                    </div>
                                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all duration-500 ${isComplete ? "bg-emerald-500" : progress > 70 ? "bg-blue-500" : progress > 40 ? "bg-amber-500" : "bg-rose-500"
                                                }`}
                                            style={{ width: `${Math.min(progress, 100)}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-between mt-4 text-sm">
                                    <div>
                                        <div className="text-slate-400">ปัจจุบัน</div>
                                        <div className="font-bold text-slate-800">{thb(target.current)}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-slate-400">เป้าหมาย</div>
                                        <div className="font-bold text-blue-600">{thb(target.amount)}</div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {targets.length === 0 && (
                    <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-slate-100">
                        <div className="text-6xl mb-4">🎯</div>
                        <h3 className="text-lg font-bold text-slate-700 mb-2">ยังไม่มีเป้าหมาย</h3>
                        <p className="text-slate-500 text-sm">เริ่มตั้งเป้าหมายยอดขายเพื่อติดตามผลงาน</p>
                    </div>
                )}

                {/* Tips */}
                <div className="bg-blue-50 rounded-2xl p-6 border border-blue-100">
                    <h3 className="font-bold text-blue-800 mb-2">💡 เคล็ดลับ</h3>
                    <ul className="text-sm text-blue-700 space-y-1">
                        <li>• ตั้งเป้าหมายที่ท้าทายแต่ทำได้จริง (SMART Goals)</li>
                        <li>• ติดตามความคืบหน้าเป็นประจำทุกสัปดาห์</li>
                        <li>• แบ่งเป้าหมายใหญ่เป็นเป้าหมายย่อยๆ</li>
                        <li>• ให้รางวัลทีมเมื่อบรรลุเป้าหมาย</li>
                    </ul>
                </div>

                {/* Modal */}
                {showModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold text-slate-800">เพิ่มเป้าหมายใหม่</h3>
                                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อเป้าหมาย</label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        placeholder="เช่น เป้าหมาย Q1"
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">ประเภท</label>
                                    <select
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        value={form.period}
                                        onChange={(e) => setForm({ ...form, period: e.target.value })}
                                    >
                                        <option value="monthly">รายเดือน</option>
                                        <option value="quarterly">รายไตรมาส</option>
                                        <option value="yearly">รายปี</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">เป้าหมาย (บาท)</label>
                                    <input
                                        type="number"
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        placeholder="1000000"
                                        value={form.amount}
                                        onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                    />
                                </div>

                                <button
                                    onClick={addTarget}
                                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200"
                                >
                                    เพิ่มเป้าหมาย
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
