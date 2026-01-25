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
import {
  type Product,
  type Variant,
  type VariantStock,
  type Lot,
} from "@/lib/stockService";
import { AlertTriangle, ArrowLeft, Clock } from "lucide-react";

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

function daysUntil(dateStr?: string) {
  if (!dateStr) return Number.POSITIVE_INFINITY;
  const target = new Date(dateStr + "T00:00:00");
  if (Number.isNaN(target.getTime())) return Number.POSITIVE_INFINITY;
  const diff = target.getTime() - new Date().setHours(0, 0, 0, 0);
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function AlertsPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);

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

    const unsubStock = onSnapshot(
      collection(db, COL.variantStock),
      (snap) => setVariantStock(snap.docs.map((d) => ({ id: d.id, ...d.data() } as VariantStock)))
    );

    const unsubLots = onSnapshot(
      query(collection(db, COL.lots), orderBy("expire_date")),
      (snap) => setLots(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Lot)))
    );

    return () => {
      unsubProducts();
      unsubVariants();
      unsubStock();
      unsubLots();
    };
  }, [user, can]);

  const productById = useMemo(() => {
    const m: Record<string, Product> = {};
    for (const p of products) m[p.product_id] = p;
    return m;
  }, [products]);

  const stockByVariant = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const row of variantStock) {
      totals[row.variant_id] = (totals[row.variant_id] || 0) + (row.quantity || 0);
    }
    return totals;
  }, [variantStock]);

  const lowVariants = useMemo(() => {
    return variants
      .map((v) => ({
        variant: v,
        quantity: stockByVariant[v.variant_id] || 0,
      }))
      .filter((v) => (v.variant.reorder_point || 0) > 0 && v.quantity <= (v.variant.reorder_point || 0))
      .sort((a, b) => a.quantity - b.quantity);
  }, [variants, stockByVariant]);

  const expiringLots = useMemo(() => {
    return lots
      .map((lot) => ({
        lot,
        days: daysUntil(lot.expire_date),
      }))
      .filter((l) => l.lot.quantity > 0 && l.days <= 90)
      .sort((a, b) => a.days - b.days);
  }, [lots]);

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
              <AlertTriangle className="text-rose-600" /> Alerts
            </h1>
            <p className="text-slate-500 text-sm mt-1">Low stock and expiry warnings</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Low Stock (Variant)</h2>
            {lowVariants.length === 0 ? (
              <div className="text-sm text-slate-500">No low stock</div>
            ) : (
              <div className="space-y-2">
                {lowVariants.map(({ variant, quantity }) => {
                  const product = productById[variant.product_id];
                  return (
                    <div key={variant.variant_id} className="flex items-center justify-between bg-rose-50 rounded-xl px-3 py-2">
                      <div>
                        <div className="text-sm font-medium text-slate-800">
                          {product?.product_name || ""} - {variant.variant_name}
                        </div>
                        <div className="text-xs text-slate-500">Reorder: {num(variant.reorder_point || 0)}</div>
                      </div>
                      <div className="text-sm font-semibold text-rose-600">
                        {num(quantity)} {variant.unit}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Lots Expiring (≤ 90 days)</h2>
            {expiringLots.length === 0 ? (
              <div className="text-sm text-slate-500">No expiring lots</div>
            ) : (
              <div className="space-y-2">
                {expiringLots.map(({ lot, days }) => {
                  const variant = variants.find((v) => v.variant_id === lot.variant_id);
                  const product = variant ? productById[variant.product_id] : undefined;
                  return (
                    <div key={lot.lot_id} className="flex items-center justify-between bg-amber-50 rounded-xl px-3 py-2">
                      <div>
                        <div className="text-sm font-medium text-slate-800">
                          {product?.product_name || ""} - {variant?.variant_name || lot.variant_id}
                        </div>
                        <div className="text-xs text-slate-500">Lot: {lot.lot_number}</div>
                      </div>
                      <div className="text-sm font-semibold text-amber-700 flex items-center gap-2">
                        <Clock size={14} /> {days} days
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
