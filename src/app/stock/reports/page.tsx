"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import { exportTableToExcel } from "@/lib/exportExcel";
import {
  type Product,
  type Variant,
  type VariantStock,
  type StockMovement,
  type Warehouse,
  type Lot,
} from "@/lib/stockService";
import {
  ArrowLeft,
  BarChart3,
  TrendingUp,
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
  const { can, loading: permLoading } = usePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);

  useEffect(() => {
    if (!user || !can("stock", "read")) return;

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("product_name")),
      (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
    );

    const unsubVariants = onSnapshot(
      query(collection(db, COL.variants), orderBy("variant_name")),
      (snap) => setVariants(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Variant)))
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses), orderBy("name")),
      (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
    );

    const unsubStock = onSnapshot(
      collection(db, COL.variantStock),
      (snap) => setVariantStock(snap.docs.map((d) => ({ id: d.id, ...d.data() } as VariantStock)))
    );

    const unsubLots = onSnapshot(
      query(collection(db, COL.lots), orderBy("expire_date")),
      (snap) => setLots(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Lot)))
    );

    const unsubMovements = onSnapshot(
      query(collection(db, COL.stockMovements), orderBy("createdAt", "desc")),
      (snap) => setMovements(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement)))
    );

    return () => {
      unsubProducts();
      unsubVariants();
      unsubWarehouses();
      unsubStock();
      unsubLots();
      unsubMovements();
    };
  }, [user, can]);

  const productById = useMemo(() => {
    const m: Record<string, Product> = {};
    for (const p of products) m[p.product_id] = p;
    return m;
  }, [products]);

  const variantById = useMemo(() => {
    const m: Record<string, Variant> = {};
    for (const v of variants) m[v.variant_id] = v;
    return m;
  }, [variants]);

  const stats = useMemo(() => {
    const stockByVariant: Record<string, number> = {};
    for (const s of variantStock) {
      stockByVariant[s.variant_id] = (stockByVariant[s.variant_id] ?? 0) + (s.quantity || 0);
    }

    let totalItems = 0;
    for (const qty of Object.values(stockByVariant)) totalItems += qty;

    const valueByVariant: Record<string, number> = {};
    const valueByWarehouse: Record<string, number> = {};
    for (const lot of lots) {
      const value = (lot.quantity || 0) * (lot.cost_price || 0);
      valueByVariant[lot.variant_id] = (valueByVariant[lot.variant_id] || 0) + value;
      valueByWarehouse[lot.warehouse_location] = (valueByWarehouse[lot.warehouse_location] || 0) + value;
    }

    const totalValue = Object.values(valueByVariant).reduce((sum, v) => sum + v, 0);

    const totalIn = movements.filter((m) => m.type === "IN").reduce((sum, m) => sum + (m.qty || 0), 0);
    const totalOut = movements.filter((m) => m.type === "OUT").reduce((sum, m) => sum + (m.qty || 0), 0);

    const variantValues = variants
      .map((v) => {
        const qty = stockByVariant[v.variant_id] ?? 0;
        return {
          ...v,
          currentStock: qty,
          value: valueByVariant[v.variant_id] || 0,
        };
      })
      .sort((a, b) => b.value - a.value);

    const warehouseStock = warehouses
      .map((w) => {
        const totalValue = valueByWarehouse[w.id] || 0;
        const totalItems = variantStock
          .filter((s) => s.warehouse_id === w.id)
          .reduce((sum, s) => sum + (s.quantity || 0), 0);
        return { ...w, totalItems, totalValue };
      })
      .sort((a, b) => b.totalValue - a.totalValue);

    return {
      totalVariants: variants.length,
      totalItems,
      totalValue,
      totalIn,
      totalOut,
      topVariants: variantValues.slice(0, 10),
      allVariants: variantValues,
      warehouseStock,
    };
  }, [variants, variantStock, lots, movements, warehouses]);

  const exportPDF = async () => {
    setExporting("pdf");

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const now = new Date().toLocaleString("th-TH");

      doc.setFontSize(20);
      doc.setTextColor(30, 64, 175);
      doc.text("Stock Report - Variants", pageWidth / 2, 20, { align: "center" });

      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Generated: ${now}`, pageWidth / 2, 28, { align: "center" });

      doc.setFontSize(14);
      doc.setTextColor(30, 41, 59);
      doc.text("Summary", 14, 42);

      const summaryData = [
        ["Total Variants", `${stats.totalVariants} SKUs`],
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

      let finalY = (doc as any).lastAutoTable.finalY + 15;
      doc.setFontSize(14);
      doc.setTextColor(30, 41, 59);
      doc.text("Variant Stock Details", 14, finalY);

      const variantData = stats.allVariants.map((v, idx) => {
        const product = productById[v.product_id];
        return [
          (idx + 1).toString(),
          product?.product_name || "",
          v.variant_name,
          v.spec || "-",
          num(v.currentStock),
          v.unit,
          thbPlain(v.value),
        ];
      });

      autoTable(doc, {
        startY: finalY + 4,
        head: [["#", "Product", "Variant", "Spec", "Stock", "Unit", "Value (THB)"]],
        body: variantData,
        theme: "striped",
        headStyles: { fillColor: [16, 185, 129], textColor: 255 },
        styles: { fontSize: 8 },
        columnStyles: {
          0: { halign: "center", cellWidth: 10 },
          4: { halign: "right" },
          6: { halign: "right" },
        },
      });

      finalY = (doc as any).lastAutoTable.finalY + 15;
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

      doc.save(`stock-report-${new Date().toISOString().split("T")[0]}.pdf`);
    } catch (error) {
      console.error("PDF export error:", error);
      alert("PDF export failed");
    } finally {
      setExporting(null);
    }
  };

  const exportExcel = async () => {
    setExporting("excel");

    try {
      const rows = stats.allVariants.map((v) => {
        const product = productById[v.product_id];
        return {
          product: product?.product_name || "",
          variant: v.variant_name,
          spec: v.spec || "",
          stock: v.currentStock,
          unit: v.unit,
          value: v.value,
        };
      });

      exportTableToExcel(rows, {
        filename: "stock-report",
        title: "Stock Report (Variants)",
        summary: [
          ["Total Variants", stats.totalVariants],
          ["Total Items", stats.totalItems],
          ["Total Value", stats.totalValue],
        ],
      });
    } catch (error) {
      console.error("Excel export error:", error);
      alert("Excel export failed");
    } finally {
      setExporting(null);
    }
  };

  if (loading || permLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">Loading...</div>
      </div>
    );
  }

  if (!can("stock", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        <div className="flex items-center gap-4">
          <Link href="/stock">
            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
              <ArrowLeft size={20} className="text-slate-600" />
            </button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <BarChart3 className="text-emerald-600" /> Stock Reports
            </h1>
            <p className="text-slate-500 text-sm mt-1">Variant-level summary</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="bg-blue-100 text-blue-600 p-2 rounded-lg">
                <BarChart3 size={20} />
              </div>
              <span className="text-sm text-slate-500">Total Variants</span>
            </div>
            <div className="text-2xl font-bold text-slate-800">{num(stats.totalVariants)}</div>
            <div className="text-xs text-slate-400">{num(stats.totalItems)} units</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="bg-emerald-100 text-emerald-600 p-2 rounded-lg">
                <DollarSign size={20} />
              </div>
              <span className="text-sm text-slate-500">Total Value</span>
            </div>
            <div className="text-2xl font-bold text-emerald-600">{thb(stats.totalValue)}</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="bg-green-100 text-green-600 p-2 rounded-lg">
                <ArrowDownCircle size={20} />
              </div>
              <span className="text-sm text-slate-500">Total IN</span>
            </div>
            <div className="text-2xl font-bold text-green-600">{num(stats.totalIn)}</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className="bg-red-100 text-red-600 p-2 rounded-lg">
                <ArrowUpCircle size={20} />
              </div>
              <span className="text-sm text-slate-500">Total OUT</span>
            </div>
            <div className="text-2xl font-bold text-red-600">{num(stats.totalOut)}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <TrendingUp size={20} className="text-blue-600" /> Top Variants by Value
            </h2>
            <div className="space-y-3">
              {stats.topVariants.map((variant, idx) => {
                const product = productById[variant.product_id];
                return (
                  <div key={variant.variant_id} className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600">
                      {idx + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-slate-800 truncate">
                        {product?.product_name || ""} - {variant.variant_name}
                      </div>
                      <div className="text-xs text-slate-400">{variant.spec}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-800">{thb(variant.value)}</div>
                      <div className="text-xs text-slate-400">{num(variant.currentStock)} {variant.unit}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <BarChart3 size={20} className="text-purple-600" /> Stock by Warehouse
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
                      <span className="text-xs text-slate-400">{num(wh.totalItems)} units</span>
                      <span className="text-xs text-slate-400">{percentage.toFixed(1)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Export</h2>
          <div className="flex flex-wrap gap-4">
            <button
              onClick={exportExcel}
              disabled={exporting !== null}
              className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-200"
            >
              {exporting === "excel" ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
              Export Excel
            </button>
            <button
              onClick={exportPDF}
              disabled={exporting !== null}
              className="flex items-center gap-2 px-6 py-3 bg-rose-600 text-white rounded-xl text-sm font-medium hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-rose-200"
            >
              {exporting === "pdf" ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
              Export PDF
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
