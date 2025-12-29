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
    type StockMovement,
    type Warehouse,
} from "@/lib/stockService";
import {
    ArrowLeft,
    BarChart3,
    TrendingUp,
    Package,
    DollarSign,
    ArrowUpCircle,
    ArrowDownCircle,
    FileText,
    Download,
    Loader2,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function thb(n: number) {
    return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function thbPlain(n: number) {
    return new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 }).format(n || 0);
}

function num(n: number) {
    return new Intl.NumberFormat("th-TH").format(n || 0);
}

export default function ReportsPage() {
    const { user, loading } = useAuth();
    const [products, setProducts] = useState<Product[]>([]);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
    const [movements, setMovements] = useState<StockMovement[]>([]);
    const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);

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

        const unsubMovements = onSnapshot(
            query(collection(db, COL.stockMovements), orderBy("createdAt", "desc")),
            (snap) => setMovements(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement)))
        );

        return () => {
            unsubProducts();
            unsubWarehouses();
            unsubStock();
            unsubMovements();
        };
    }, [user]);

    const stats = useMemo(() => {
        // Stock by product
        const stockByProduct: Record<string, number> = {};
        for (const s of stockCurrent) {
            if (s.productId) {
                stockByProduct[s.productId] = (stockByProduct[s.productId] ?? 0) + (s.quantity || 0);
            }
        }

        // Total value
        let totalValue = 0;
        let totalItems = 0;
        for (const p of products) {
            const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
            totalValue += qty * (p.costPrice || 0);
            totalItems += qty;
        }

        // Movement stats
        const totalIn = movements.filter(m => m.type === "IN").reduce((sum, m) => sum + (m.quantity || 0), 0);
        const totalOut = movements.filter(m => m.type === "OUT").reduce((sum, m) => sum + (m.quantity || 0), 0);

        // Top products by value
        const productValues = products.map(p => {
            const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
            return {
                ...p,
                currentStock: qty,
                value: qty * (p.costPrice || 0),
            };
        }).sort((a, b) => b.value - a.value);

        // Stock by warehouse
        const warehouseStock = warehouses.map(w => {
            const whStock = stockCurrent.filter(s => s.warehouseId === w.id);
            let totalItems = 0;
            let totalValue = 0;

            for (const s of whStock) {
                const product = products.find(p => p.id === s.productId || p.code === s.productId);
                totalItems += s.quantity || 0;
                if (product) {
                    totalValue += (s.quantity || 0) * (product.costPrice || 0);
                }
            }

            return { ...w, totalItems, totalValue };
        }).sort((a, b) => b.totalValue - a.totalValue);

        return {
            totalProducts: products.length,
            totalItems,
            totalValue,
            totalIn,
            totalOut,
            topProducts: productValues.slice(0, 10),
            allProducts: productValues,
            warehouseStock,
            stockByProduct,
        };
    }, [products, stockCurrent, movements, warehouses]);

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
            doc.text("Stock Report - KNA", pageWidth / 2, 20, { align: "center" });

            doc.setFontSize(10);
            doc.setTextColor(100);
            doc.text(`Generated: ${now}`, pageWidth / 2, 28, { align: "center" });

            // Summary Section
            doc.setFontSize(14);
            doc.setTextColor(30, 41, 59);
            doc.text("Summary", 14, 42);

            const summaryData = [
                ["Total Products", `${stats.totalProducts} SKUs`],
                ["Total Items", `${num(stats.totalItems)} units`],
                ["Total Value", `${thbPlain(stats.totalValue)} THB`],
                ["Total IN", `${num(stats.totalIn)} units`],
                ["Total OUT", `${num(stats.totalOut)} units`],
            ];

            autoTable(doc, {
                startY: 46,
                head: [["Metric", "Value"]],
                body: summaryData,
                theme: "grid",
                headStyles: { fillColor: [59, 130, 246], textColor: 255 },
                styles: { fontSize: 10 },
                columnStyles: { 0: { fontStyle: "bold" } },
            });

            // Product Stock Table
            let finalY = (doc as any).lastAutoTable.finalY + 15;

            doc.setFontSize(14);
            doc.setTextColor(30, 41, 59);
            doc.text("Product Stock Details", 14, finalY);

            const productData = stats.allProducts.map((p, idx) => [
                (idx + 1).toString(),
                p.code,
                p.name,
                p.category || "-",
                num(p.currentStock),
                p.unit,
                thbPlain(p.costPrice || 0),
                thbPlain(p.value),
            ]);

            autoTable(doc, {
                startY: finalY + 4,
                head: [["#", "Code", "Product", "Category", "Stock", "Unit", "Cost", "Value (THB)"]],
                body: productData,
                theme: "striped",
                headStyles: { fillColor: [16, 185, 129], textColor: 255 },
                styles: { fontSize: 8 },
                columnStyles: {
                    0: { halign: "center", cellWidth: 10 },
                    4: { halign: "right" },
                    6: { halign: "right" },
                    7: { halign: "right" },
                },
            });

            // Warehouse Stock
            finalY = (doc as any).lastAutoTable.finalY + 15;

            // Check if we need a new page
            if (finalY > 250) {
                doc.addPage();
                finalY = 20;
            }

            doc.setFontSize(14);
            doc.setTextColor(30, 41, 59);
            doc.text("Stock by Warehouse", 14, finalY);

            const warehouseData = stats.warehouseStock.map((w) => [
                w.name,
                w.location || "-",
                num(w.totalItems),
                thbPlain(w.totalValue),
                `${stats.totalValue > 0 ? ((w.totalValue / stats.totalValue) * 100).toFixed(1) : 0}%`,
            ]);

            autoTable(doc, {
                startY: finalY + 4,
                head: [["Warehouse", "Location", "Items", "Value (THB)", "% of Total"]],
                body: warehouseData,
                theme: "striped",
                headStyles: { fillColor: [139, 92, 246], textColor: 255 },
                styles: { fontSize: 9 },
                columnStyles: {
                    2: { halign: "right" },
                    3: { halign: "right" },
                    4: { halign: "center" },
                },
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

            // Save
            doc.save(`stock-report-${new Date().toISOString().split("T")[0]}.pdf`);
        } catch (error) {
            console.error("PDF export error:", error);
            alert("เกิดข้อผิดพลาดในการส่งออก PDF");
        } finally {
            setExporting(null);
        }
    };

    // Export to Excel (CSV)
    const exportExcel = async () => {
        setExporting("excel");

        try {
            // Create CSV content
            const headers = ["Code", "Product", "Category", "Stock", "Unit", "Cost Price", "Value"];
            const rows = stats.allProducts.map(p => [
                p.code,
                p.name,
                p.category || "",
                p.currentStock,
                p.unit,
                p.costPrice || 0,
                p.value,
            ]);

            let csv = "\uFEFF"; // BOM for UTF-8
            csv += headers.join(",") + "\n";
            rows.forEach(row => {
                csv += row.map(cell => {
                    const str = String(cell);
                    return str.includes(",") ? `"${str}"` : str;
                }).join(",") + "\n";
            });

            // Summary at the end
            csv += "\n";
            csv += "Summary\n";
            csv += `Total Products,${stats.totalProducts}\n`;
            csv += `Total Items,${stats.totalItems}\n`;
            csv += `Total Value,${stats.totalValue}\n`;

            // Download
            const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `stock-report-${new Date().toISOString().split("T")[0]}.csv`;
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
                    <Link href="/stock">
                        <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                            <ArrowLeft size={20} className="text-slate-600" />
                        </button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                            <BarChart3 className="text-emerald-600" /> รายงานสต็อก
                        </h1>
                        <p className="text-slate-500 text-sm mt-1">สรุปข้อมูลและวิเคราะห์สต็อก</p>
                    </div>
                </div>

                {/* Summary KPIs */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="bg-blue-100 text-blue-600 p-2 rounded-lg">
                                <Package size={20} />
                            </div>
                            <span className="text-sm text-slate-500">สินค้าทั้งหมด</span>
                        </div>
                        <div className="text-2xl font-bold text-slate-800">{num(stats.totalItems)}</div>
                        <div className="text-xs text-slate-400">{stats.totalProducts} SKUs</div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="bg-emerald-100 text-emerald-600 p-2 rounded-lg">
                                <DollarSign size={20} />
                            </div>
                            <span className="text-sm text-slate-500">มูลค่ารวม</span>
                        </div>
                        <div className="text-2xl font-bold text-emerald-600">{thb(stats.totalValue)}</div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="bg-green-100 text-green-600 p-2 rounded-lg">
                                <ArrowDownCircle size={20} />
                            </div>
                            <span className="text-sm text-slate-500">รับเข้าทั้งหมด</span>
                        </div>
                        <div className="text-2xl font-bold text-green-600">{num(stats.totalIn)}</div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="bg-red-100 text-red-600 p-2 rounded-lg">
                                <ArrowUpCircle size={20} />
                            </div>
                            <span className="text-sm text-slate-500">เบิกออกทั้งหมด</span>
                        </div>
                        <div className="text-2xl font-bold text-red-600">{num(stats.totalOut)}</div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Top Products by Value */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <TrendingUp size={20} className="text-blue-600" />
                            สินค้ามูลค่าสูงสุด
                        </h2>
                        <div className="space-y-3">
                            {stats.topProducts.map((product, idx) => (
                                <div key={product.id} className="flex items-center gap-4">
                                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600">
                                        {idx + 1}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="font-medium text-slate-800 truncate">{product.name}</div>
                                        <div className="text-xs text-slate-400">{product.code}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-bold text-slate-800">{thb(product.value)}</div>
                                        <div className="text-xs text-slate-400">{num(product.currentStock)} {product.unit}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Stock by Warehouse */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <BarChart3 size={20} className="text-purple-600" />
                            สต็อกแยกตามคลัง
                        </h2>
                        <div className="space-y-4">
                            {stats.warehouseStock.map((wh) => {
                                const percentage = stats.totalValue > 0 ? (wh.totalValue / stats.totalValue) * 100 : 0;
                                return (
                                    <div key={wh.id}>
                                        <div className="flex justify-between mb-1">
                                            <span className="font-medium text-slate-700">{wh.name}</span>
                                            <span className="text-sm text-slate-500">{thb(wh.totalValue)}</span>
                                        </div>
                                        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full"
                                                style={{ width: `${percentage}%` }}
                                            />
                                        </div>
                                        <div className="flex justify-between mt-1">
                                            <span className="text-xs text-slate-400">{num(wh.totalItems)} ชิ้น</span>
                                            <span className="text-xs text-slate-400">{percentage.toFixed(1)}%</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Export Actions */}
                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                    <h2 className="text-lg font-bold text-slate-800 mb-4">ส่งออกรายงาน</h2>
                    <div className="flex flex-wrap gap-4">
                        <button
                            onClick={exportExcel}
                            disabled={exporting !== null}
                            className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-200"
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
                            className="flex items-center gap-2 px-6 py-3 bg-rose-600 text-white rounded-xl text-sm font-medium hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-rose-200"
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
                        รายงานจะถูกดาวน์โหลดไปยังเครื่องของคุณ
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
