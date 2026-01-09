"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { type Order } from "@/lib/orderService";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
    ArrowLeft,
    FileText,
    Download,
    Loader2,
    Calendar,
    Filter,
} from "lucide-react";

const thb = (n: number) => new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
const thbPlain = (n: number) => new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 }).format(n || 0);
const num = (n: number) => new Intl.NumberFormat("th-TH").format(n || 0);

const resolveDate = (value: unknown): Date | null => {
    if (!value) return null;
    if (value instanceof Date) return value;
    if (typeof value === "string" || typeof value === "number") {
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof value === "object" && "toDate" in value) {
        const toDate = (value as { toDate?: () => Date }).toDate;
        if (typeof toDate === "function") return toDate();
    }
    return null;
};

function fmtDate(ts: unknown) {
    const d = resolveDate(ts);
    if (!d) return "-";
    return d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
}

export default function SalesReportsPage() {
    const { user, loading } = useAuth();
    const [orders, setOrders] = useState<Order[]>([]);
    const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

    useEffect(() => {
        if (!user) return;

        const q = query(collection(db, COL.orders), orderBy("createdAt", "desc"));
        const unsub = onSnapshot(q, (snap) => {
            const allOrders = snap.docs.map(d => ({ id: d.id, ...d.data() } as Order));
            setOrders(allOrders.filter(o => o.status !== "cancelled"));
        });

        return () => unsub();
    }, [user]);

    const filteredOrders = useMemo(() => {
        return orders.filter(o => {
            const d = resolveDate(o.createdAt);
            if (!d) return true;
            if (dateFrom && d < new Date(dateFrom)) return false;
            if (dateTo && d > new Date(dateTo + "T23:59:59")) return false;
            return true;
        });
    }, [orders, dateFrom, dateTo]);

    const stats = useMemo(() => {
        const totalSales = filteredOrders.reduce((sum, o) => sum + (o.total || 0), 0);
        const totalOrders = filteredOrders.length;
        const aov = totalOrders > 0 ? totalSales / totalOrders : 0;

        // Group by sales rep
        const salesReps: Record<string, { name: string; orders: number; sales: number }> = {};
        filteredOrders.forEach(o => {
            const id = o.salesRepId || "unknown";
            if (!salesReps[id]) salesReps[id] = { name: o.salesRepName || "ไม่ระบุ", orders: 0, sales: 0 };
            salesReps[id].orders++;
            salesReps[id].sales += o.total || 0;
        });

        // Group by clinic
        const clinics: Record<string, { name: string; orders: number; sales: number }> = {};
        filteredOrders.forEach(o => {
            if (!clinics[o.clinicId]) clinics[o.clinicId] = { name: o.clinicName, orders: 0, sales: 0 };
            clinics[o.clinicId].orders++;
            clinics[o.clinicId].sales += o.total || 0;
        });

        return {
            totalSales,
            totalOrders,
            aov,
            salesReps: Object.values(salesReps).sort((a, b) => b.sales - a.sales),
            clinics: Object.values(clinics).sort((a, b) => b.sales - a.sales),
        };
    }, [filteredOrders]);

    // Export to PDF
    const exportPDF = async () => {
        setExporting("pdf");

        try {
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.getWidth();
            const now = new Date().toLocaleString("th-TH");

            // Title
            doc.setFontSize(20);
            doc.setTextColor(30, 64, 175);
            doc.text("Sales Report - KNA", pageWidth / 2, 20, { align: "center" });

            doc.setFontSize(10);
            doc.setTextColor(100);
            doc.text(`Generated: ${now}`, pageWidth / 2, 28, { align: "center" });
            if (dateFrom || dateTo) {
                doc.text(`Period: ${dateFrom || "Start"} to ${dateTo || "Now"}`, pageWidth / 2, 35, { align: "center" });
            }

            // Summary
            let startY = 45;
            doc.setFontSize(14);
            doc.setTextColor(30, 41, 59);
            doc.text("Summary", 14, startY);

            autoTable(doc, {
                startY: startY + 4,
                head: [["Metric", "Value"]],
                body: [
                    ["Total Orders", num(stats.totalOrders)],
                    ["Total Sales", `${thbPlain(stats.totalSales)} THB`],
                    ["Average Order Value", `${thbPlain(stats.aov)} THB`],
                ],
                theme: "grid",
                headStyles: { fillColor: [16, 185, 129], textColor: 255 },
                styles: { fontSize: 10 },
            });

            // Orders Table
            let finalY = (doc as any).lastAutoTable.finalY + 15;
            doc.setFontSize(14);
            doc.setTextColor(30, 41, 59);
            doc.text("Order Details", 14, finalY);

            const orderData = filteredOrders.map((o, idx) => [
                (idx + 1).toString(),
                o.orderNumber,
                o.clinicName,
                o.salesRepName || "-",
                fmtDate(o.createdAt),
                thbPlain(o.total),
            ]);

            autoTable(doc, {
                startY: finalY + 4,
                head: [["#", "Order", "Clinic", "Sales Rep", "Date", "Total (THB)"]],
                body: orderData,
                theme: "striped",
                headStyles: { fillColor: [59, 130, 246], textColor: 255 },
                styles: { fontSize: 8 },
                columnStyles: {
                    0: { halign: "center", cellWidth: 10 },
                    5: { halign: "right" },
                },
            });

            // Sales Rep Summary
            finalY = (doc as any).lastAutoTable.finalY + 15;
            if (finalY > 250) {
                doc.addPage();
                finalY = 20;
            }

            doc.setFontSize(14);
            doc.text("Sales Rep Performance", 14, finalY);

            autoTable(doc, {
                startY: finalY + 4,
                head: [["Sales Rep", "Orders", "Total Sales (THB)"]],
                body: stats.salesReps.map(s => [s.name, num(s.orders), thbPlain(s.sales)]),
                theme: "striped",
                headStyles: { fillColor: [139, 92, 246], textColor: 255 },
                styles: { fontSize: 9 },
                columnStyles: { 1: { halign: "center" }, 2: { halign: "right" } },
            });

            // Footer
            const pageCount = doc.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(150);
                doc.text(
                    `Page ${i} of ${pageCount} | K.N.A. Inter Pharma Management System`,
                    pageWidth / 2,
                    doc.internal.pageSize.getHeight() - 10,
                    { align: "center" }
                );
            }

            doc.save(`sales-report-${new Date().toISOString().split("T")[0]}.pdf`);
        } catch (error) {
            console.error("PDF export error:", error);
            alert("เกิดข้อผิดพลาดในการส่งออก PDF");
        } finally {
            setExporting(null);
        }
    };

    // Export to Excel
    const exportExcel = async () => {
        setExporting("excel");

        try {
            const headers = ["Order Number", "Clinic", "Sales Rep", "Date", "Subtotal", "Discount", "Total", "Status", "Payment"];
            const rows = filteredOrders.map(o => [
                o.orderNumber,
                o.clinicName,
                o.salesRepName || "",
                fmtDate(o.createdAt),
                o.subtotal,
                o.discount,
                o.total,
                o.status,
                o.paymentStatus,
            ]);

            let csv = "\uFEFF";
            csv += headers.join(",") + "\n";
            rows.forEach(row => {
                csv += row.map(cell => {
                    const str = String(cell);
                    return str.includes(",") ? `"${str}"` : str;
                }).join(",") + "\n";
            });

            csv += "\n";
            csv += "Summary\n";
            csv += `Total Orders,${stats.totalOrders}\n`;
            csv += `Total Sales,${stats.totalSales}\n`;
            csv += `AOV,${stats.aov}\n`;

            const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `sales-report-${new Date().toISOString().split("T")[0]}.csv`;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Excel export error:", error);
            alert("เกิดข้อผิดพลาดในการส่งออก Excel");
        } finally {
            setExporting(null);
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
                    <Link href="/sales">
                        <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                            <ArrowLeft size={20} className="text-slate-600" />
                        </button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                            <FileText className="text-purple-600" /> รายงานการขาย
                        </h1>
                        <p className="text-slate-500 text-sm mt-1">ส่งออกรายงาน PDF และ Excel</p>
                    </div>
                </div>

                {/* Filters */}
                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                    <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <Filter size={20} className="text-slate-500" />
                        กรองข้อมูล
                    </h3>
                    <div className="flex flex-wrap gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">ตั้งแต่</label>
                            <input
                                type="date"
                                className="px-4 py-2 border border-slate-200 rounded-xl"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">ถึง</label>
                            <input
                                type="date"
                                className="px-4 py-2 border border-slate-200 rounded-xl"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                            />
                        </div>
                        <div className="flex items-end">
                            <button
                                onClick={() => { setDateFrom(""); setDateTo(""); }}
                                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl"
                            >
                                ล้างตัวกรอง
                            </button>
                        </div>
                    </div>
                </div>

                {/* Summary */}
                <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="text-sm text-slate-500">ออเดอร์ทั้งหมด</div>
                        <div className="text-2xl font-bold text-slate-800 mt-1">{num(stats.totalOrders)}</div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="text-sm text-slate-500">ยอดขายรวม</div>
                        <div className="text-2xl font-bold text-emerald-600 mt-1">{thb(stats.totalSales)}</div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="text-sm text-slate-500">ยอดเฉลี่ย/บิล</div>
                        <div className="text-2xl font-bold text-blue-600 mt-1">{thb(stats.aov)}</div>
                    </div>
                </div>

                {/* Export Actions */}
                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                    <h3 className="font-bold text-slate-800 mb-4">ส่งออกรายงาน</h3>
                    <div className="flex flex-wrap gap-4">
                        <button
                            onClick={exportExcel}
                            disabled={exporting !== null}
                            className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 shadow-lg shadow-emerald-200"
                        >
                            {exporting === "excel" ? (
                                <Loader2 size={18} className="animate-spin" />
                            ) : (
                                <Download size={18} />
                            )}
                            ส่งออก Excel (CSV)
                        </button>
                        <button
                            onClick={exportPDF}
                            disabled={exporting !== null}
                            className="flex items-center gap-2 px-6 py-3 bg-rose-600 text-white rounded-xl text-sm font-medium hover:bg-rose-700 disabled:opacity-50 shadow-lg shadow-rose-200"
                        >
                            {exporting === "pdf" ? (
                                <Loader2 size={18} className="animate-spin" />
                            ) : (
                                <FileText size={18} />
                            )}
                            ส่งออก PDF
                        </button>
                    </div>
                    <p className="text-xs text-slate-400 mt-3">
                        รายงานจะถูกดาวน์โหลดไปยังเครื่องของคุณ ({num(filteredOrders.length)} ออเดอร์)
                    </p>
                </div>

                {/* Preview Table */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-slate-100">
                        <h3 className="font-bold text-slate-800">ตัวอย่างข้อมูล</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead className="bg-slate-50 text-left text-xs text-slate-500">
                                <tr>
                                    <th className="py-3 px-4">เลขออเดอร์</th>
                                    <th>คลินิก</th>
                                    <th>Sales Rep</th>
                                    <th>วันที่</th>
                                    <th className="text-right">ยอดรวม</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredOrders.slice(0, 10).map((o) => (
                                    <tr key={o.id} className="border-b hover:bg-slate-50">
                                        <td className="py-3 px-4 font-mono">{o.orderNumber}</td>
                                        <td>{o.clinicName}</td>
                                        <td>{o.salesRepName || "-"}</td>
                                        <td>{fmtDate(o.createdAt)}</td>
                                        <td className="text-right font-bold">{thb(o.total)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {filteredOrders.length > 10 && (
                        <div className="p-4 text-center text-slate-400 text-sm">
                            แสดง 10 รายการแรก จากทั้งหมด {filteredOrders.length} รายการ
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
