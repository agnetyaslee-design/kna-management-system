"use client";

import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/lib/useAuth";
import Link from "next/link";

type FAQItem = {
    question: string;
    answer: string;
    category: string;
};

const FAQ_ITEMS: FAQItem[] = [
    {
        category: "ทั่วไป",
        question: "ระบบ K.N.A. Management คืออะไร?",
        answer: "ระบบ K.N.A. Management คือระบบจัดการองค์กรแบบครบวงจร ประกอบด้วยระบบจัดการสินค้า สต็อก ลูกค้า การขาย และการตลาด",
    },
    {
        category: "ทั่วไป",
        question: "ใครสามารถใช้งานระบบนี้ได้บ้าง?",
        answer: "พนักงานที่ได้รับการอนุมัติจาก Admin เท่านั้น โดยสิทธิ์การใช้งานจะขึ้นอยู่กับทีมที่ได้รับมอบหมาย",
    },
    {
        category: "บัญชี",
        question: "ฉันลืมรหัสผ่าน ทำอย่างไร?",
        answer: "เนื่องจากระบบใช้ Google Sign-In คุณสามารถรีเซ็ตรหัสผ่านได้ที่หน้า Google Account ของคุณ",
    },
    {
        category: "บัญชี",
        question: "ฉันต้องการเปลี่ยนอีเมล ทำได้ไหม?",
        answer: "ไม่สามารถเปลี่ยน Email ได้เนื่องจากใช้ Google Account ในการยืนยันตัวตน หากต้องการใช้ Email อื่น กรุณาติดต่อ Admin",
    },
    {
        category: "สิทธิ์การใช้งาน",
        question: "ทำไมฉันเข้าบางหน้าไม่ได้?",
        answer: "สิทธิ์การเข้าถึงขึ้นอยู่กับทีมของคุณ เช่น ทีม Sales จะเข้าหน้า Stock ไม่ได้ หากต้องการสิทธิ์เพิ่มเติม กรุณาติดต่อ Admin",
    },
    {
        category: "สิทธิ์การใช้งาน",
        question: "ฉันเป็นพนักงานใหม่ ต้องทำอย่างไร?",
        answer: "1) Login ด้วย Google Account 2) รอ Admin อนุมัติและกำหนดทีม 3) หลังได้รับอนุมัติจะสามารถใช้งานได้ทันที",
    },
    {
        category: "การใช้งาน",
        question: "ข้อมูลจะอัปเดตทันทีไหม?",
        answer: "ใช่ ระบบใช้ Real-time Database ข้อมูลจะอัปเดตทันทีที่มีการเปลี่ยนแปลง",
    },
    {
        category: "การใช้งาน",
        question: "ฉันสามารถใช้งานบนมือถือได้ไหม?",
        answer: "ใช่ ระบบรองรับการใช้งานบนมือถือ แท็บเล็ต และคอมพิวเตอร์",
    },
];

const CATEGORIES = ["ทั้งหมด", "ทั่วไป", "บัญชี", "สิทธิ์การใช้งาน", "การใช้งาน"];

export default function HelpPage() {
    const { user, loading } = useAuth();
    const [activeCategory, setActiveCategory] = useState("ทั้งหมด");
    const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState("");

    const filteredFAQ = FAQ_ITEMS.filter((item) => {
        const matchCategory = activeCategory === "ทั้งหมด" || item.category === activeCategory;
        const matchSearch = !searchQuery ||
            item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.answer.toLowerCase().includes(searchQuery.toLowerCase());
        return matchCategory && matchSearch;
    });

    if (loading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-sm text-slate-600">กำลังโหลด...</div>
            </div>
        );
    }

    return (
        <AppLayout>
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-800">❓ ศูนย์ช่วยเหลือ</h1>
                <p className="text-slate-500">คำถามที่พบบ่อยและข้อมูลการใช้งานระบบ</p>
            </div>

            {/* Quick Links */}
            <div className="mb-6 grid gap-4 sm:grid-cols-3">
                <Link href="/settings?tab=profile">
                    <div className="rounded-2xl border bg-white p-4 shadow-sm hover:shadow-md transition-all cursor-pointer group">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 group-hover:bg-blue-200 transition-colors">
                                <span className="text-lg">👤</span>
                            </div>
                            <div>
                                <div className="font-medium text-slate-800">จัดการโปรไฟล์</div>
                                <div className="text-xs text-slate-500">แก้ไขข้อมูลส่วนตัว</div>
                            </div>
                        </div>
                    </div>
                </Link>
                <Link href="/settings?tab=notifications">
                    <div className="rounded-2xl border bg-white p-4 shadow-sm hover:shadow-md transition-all cursor-pointer group">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 group-hover:bg-amber-200 transition-colors">
                                <span className="text-lg">🔔</span>
                            </div>
                            <div>
                                <div className="font-medium text-slate-800">การแจ้งเตือน</div>
                                <div className="text-xs text-slate-500">ตั้งค่าการแจ้งเตือน</div>
                            </div>
                        </div>
                    </div>
                </Link>
                <Link href="/settings?tab=security">
                    <div className="rounded-2xl border bg-white p-4 shadow-sm hover:shadow-md transition-all cursor-pointer group">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 group-hover:bg-emerald-200 transition-colors">
                                <span className="text-lg">🔒</span>
                            </div>
                            <div>
                                <div className="font-medium text-slate-800">ความปลอดภัย</div>
                                <div className="text-xs text-slate-500">จัดการรหัสผ่าน</div>
                            </div>
                        </div>
                    </div>
                </Link>
            </div>

            {/* Search */}
            <div className="mb-6">
                <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="ค้นหาคำถาม..."
                        className="w-full rounded-xl border border-slate-200 pl-12 pr-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                    />
                </div>
            </div>

            {/* Category Filter */}
            <div className="mb-6 flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                    <button
                        key={cat}
                        onClick={() => setActiveCategory(cat)}
                        className={[
                            "rounded-full px-4 py-2 text-sm font-medium transition-all",
                            activeCategory === cat
                                ? "bg-blue-600 text-white"
                                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50",
                        ].join(" ")}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {/* FAQ List */}
            <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
                {filteredFAQ.length > 0 ? (
                    filteredFAQ.map((item, index) => (
                        <div
                            key={index}
                            className="border-b border-slate-100 last:border-0"
                        >
                            <button
                                onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
                                className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                        {item.category}
                                    </span>
                                    <span className="font-medium text-slate-800">{item.question}</span>
                                </div>
                                <span className={`text-slate-400 transition-transform ${expandedIndex === index ? "rotate-180" : ""}`}>
                                    ▼
                                </span>
                            </button>
                            {expandedIndex === index && (
                                <div className="px-5 pb-5 pt-0">
                                    <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-sm text-slate-700">
                                        {item.answer}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))
                ) : (
                    <div className="p-8 text-center text-slate-500">
                        <span className="text-4xl block mb-2">🔍</span>
                        ไม่พบคำถามที่ค้นหา
                    </div>
                )}
            </div>

            {/* Contact Support */}
            <div className="mt-6 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-blue-100">
                        <span className="text-2xl">💬</span>
                    </div>
                    <div className="flex-1">
                        <h3 className="font-bold text-slate-800">ยังหาคำตอบไม่เจอ?</h3>
                        <p className="text-sm text-slate-600 mt-1">
                            ติดต่อทีม IT Support หรือ Admin ของบริษัทเพื่อขอความช่วยเหลือเพิ่มเติม
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <a
                            href="mailto:support@kna.co.th"
                            className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all"
                        >
                            📧 ส่งอีเมล
                        </a>
                        <a
                            href="tel:+6621234567"
                            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-all"
                        >
                            📞 โทร
                        </a>
                    </div>
                </div>
            </div>

            {/* System Info */}
            <div className="mt-6 text-center text-xs text-slate-400">
                K.N.A. Inter Pharma Management System v1.0.0
            </div>
        </AppLayout>
    );
}
