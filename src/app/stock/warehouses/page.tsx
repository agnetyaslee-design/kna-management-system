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
  type Warehouse,
} from "@/lib/stockService";
import { ArrowLeft, Warehouse as WarehouseIcon } from "lucide-react";

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

export default function WarehousesPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);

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

    return () => {
      unsubProducts();
      unsubVariants();
      unsubWarehouses();
      unsubStock();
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

  const stockByWarehouse = useMemo(() => {
    const result: Record<string, VariantStock[]> = {};
    for (const s of variantStock) {
      if (!result[s.warehouse_id]) result[s.warehouse_id] = [];
      result[s.warehouse_id].push(s);
    }
    return result;
  }, [variantStock]);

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
              <WarehouseIcon className="text-indigo-600" /> Warehouses
            </h1>
            <p className="text-slate-500 text-sm mt-1">{warehouses.length} warehouses</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {warehouses.map((wh) => {
            const stockRows = stockByWarehouse[wh.id] || [];
            return (
              <div key={wh.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">{wh.name}</h3>
                    <p className="text-sm text-slate-500">{wh.location || ""}</p>
                  </div>
                  <div className="text-sm text-slate-500">{stockRows.length} variants</div>
                </div>

                <div className="space-y-2">
                  {stockRows.length === 0 && (
                    <div className="text-sm text-slate-400">No stock</div>
                  )}
                  {stockRows.map((s) => {
                    const variant = variantById[s.variant_id];
                    const product = variant ? productById[variant.product_id] : undefined;
                    return (
                      <div key={s.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
                        <div>
                          <div className="text-sm font-medium text-slate-800">
                            {product?.product_name || ""} - {variant?.variant_name || s.variant_id}
                          </div>
                          <div className="text-xs text-slate-500">{variant?.spec || ""}</div>
                        </div>
                        <div className="text-sm font-semibold text-slate-800">
                          {num(s.quantity)} {variant?.unit}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
