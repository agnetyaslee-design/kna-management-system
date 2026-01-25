"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import { createOrder, type OrderItem } from "@/lib/orderService";
import { type Product, type Variant, type VariantStock, type Warehouse, type Lot } from "@/lib/stockService";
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
  const { can, loading: permLoading } = usePermissions();
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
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
    if (!user || !can("orders", "create")) return;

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

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses), orderBy("name")),
      (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
    );

    const unsubClinics = onSnapshot(
      query(collection(db, COL.clinics), orderBy("name")),
      (snap) => setClinics(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Clinic)))
    );

    return () => {
      unsubProducts();
      unsubVariants();
      unsubStock();
      unsubLots();
      unsubWarehouses();
      unsubClinics();
    };
  }, [user, can]);

  const productById = useMemo(() => {
    const m: Record<string, Product> = {};
    for (const p of products) m[p.product_id] = p;
    return m;
  }, [products]);

  const stockByWarehouse = useMemo(() => {
    const result: Record<string, Record<string, number>> = {};
    for (const s of variantStock) {
      if (!result[s.warehouse_id]) result[s.warehouse_id] = {};
      result[s.warehouse_id][s.variant_id] = (result[s.warehouse_id][s.variant_id] || 0) + (s.quantity || 0);
    }
    return result;
  }, [variantStock]);

  const avgCostByVariant = useMemo(() => {
    const totals: Record<string, { cost: number; qty: number }> = {};
    for (const lot of lots) {
      if (!totals[lot.variant_id]) totals[lot.variant_id] = { cost: 0, qty: 0 };
      totals[lot.variant_id].cost += (lot.cost_price || 0) * (lot.quantity || 0);
      totals[lot.variant_id].qty += lot.quantity || 0;
    }
    const avg: Record<string, number> = {};
    for (const [variantId, data] of Object.entries(totals)) {
      avg[variantId] = data.qty > 0 ? data.cost / data.qty : 0;
    }
    return avg;
  }, [lots]);

  const filteredVariants = useMemo(() => {
    if (!searchProduct) return variants.slice(0, 20);
    const q = searchProduct.toLowerCase();
    return variants.filter((v) => {
      const product = productById[v.product_id];
      return (
        v.variant_name.toLowerCase().includes(q) ||
        v.spec?.toLowerCase().includes(q) ||
        product?.product_name?.toLowerCase().includes(q) ||
        product?.product_id?.toLowerCase().includes(q)
      );
    });
  }, [variants, searchProduct, productById]);

  const filteredClinics = useMemo(() => {
    if (!searchClinic) return clinics.slice(0, 10);
    return clinics.filter((c) => c.name.toLowerCase().includes(searchClinic.toLowerCase()));
  }, [clinics, searchClinic]);

  const cartTotal = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
    const discountAmount = Number(discount) || 0;
    return { subtotal, discount: discountAmount, total: subtotal - discountAmount };
  }, [cart, discount]);

  const addToCart = (variant: Variant) => {
    const existing = cart.find((item) => item.variant_id === variant.variant_id);
    const product = productById[variant.product_id];
    const unitPrice = avgCostByVariant[variant.variant_id] || 0;
    if (existing) {
      setCart(
        cart.map((item) =>
          item.variant_id === variant.variant_id
            ? { ...item, quantity: item.quantity + 1, total: (item.quantity + 1) * item.unitPrice }
            : item
        )
      );
    } else {
      setCart([
        ...cart,
        {
          variant_id: variant.variant_id,
          variant_name: variant.variant_name,
          product_id: variant.product_id,
          product_name: product?.product_name || "",
          quantity: 1,
          unitPrice,
          total: unitPrice,
        },
      ]);
    }
  };

  const updateQuantity = (variantId: string, delta: number) => {
    setCart(
      cart.map((item) => {
        if (item.variant_id === variantId) {
          const newQty = Math.max(1, item.quantity + delta);
          return { ...item, quantity: newQty, total: newQty * item.unitPrice };
        }
        return item;
      })
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart(cart.filter((item) => item.variant_id !== variantId));
  };

  const handleSubmit = async () => {
    if (!user) return;
    if (!selectedClinic) {
      setNotice({ type: "error", text: "Clinic is required" });
      return;
    }
    if (!selectedWarehouse) {
      setNotice({ type: "error", text: "Warehouse is required" });
      return;
    }
    if (cart.length === 0) {
      setNotice({ type: "error", text: "Please add items" });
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

      setNotice({ type: "success", text: `Order ${result.orderNumber} created` });
      setTimeout(() => router.push("/sales/orders"), 1500);
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Create order failed" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || permLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">Loading...</div>
      </div>
    );
  }

  if (!can("orders", "create")) {
    return <AccessDenied message="Access denied" />;
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        <div className="flex items-center gap-4">
          <Link href="/sales/orders">
            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
              <ArrowLeft size={20} className="text-slate-600" />
            </button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <ShoppingCart className="text-emerald-600" /> New Order
            </h1>
            <p className="text-slate-500 text-sm mt-1">Select clinic, warehouse, and variants</p>
          </div>
        </div>

        {notice && (
          <div
            className={`rounded-xl border p-4 text-sm ${
              notice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Building2 className="text-blue-600" /> Clinic
              </h3>

              {selectedClinic ? (
                <div className="flex items-center justify-between bg-blue-50 rounded-xl p-4">
                  <div>
                    <div className="font-bold text-blue-800">{selectedClinic.name}</div>
                    {selectedClinic.address && (
                      <div className="text-sm text-blue-600">{selectedClinic.address}</div>
                    )}
                  </div>
                  <button onClick={() => setSelectedClinic(null)} className="text-blue-600 hover:text-blue-800">
                    Change
                  </button>
                </div>
              ) : (
                <div>
                  <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      type="text"
                      placeholder="Search clinic..."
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

            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800">Select Variants</h3>
                <select
                  className="px-4 py-2 border border-slate-200 rounded-xl"
                  value={selectedWarehouse}
                  onChange={(e) => setSelectedWarehouse(e.target.value)}
                >
                  <option value="">-- Warehouse --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder="Search variant..."
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl"
                  value={searchProduct}
                  onChange={(e) => setSearchProduct(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-64 overflow-y-auto">
                {filteredVariants.map((variant) => {
                  const stock = selectedWarehouse
                    ? stockByWarehouse[selectedWarehouse]?.[variant.variant_id] || 0
                    : 0;
                  const inCart = cart.find((item) => item.variant_id === variant.variant_id);
                  const product = productById[variant.product_id];

                  return (
                    <button
                      key={variant.variant_id}
                      onClick={() => addToCart(variant)}
                      disabled={!selectedWarehouse || stock <= 0}
                      className={`text-left p-3 rounded-xl border transition-all ${
                        inCart
                          ? "border-emerald-300 bg-emerald-50"
                          : stock > 0
                          ? "border-slate-200 hover:border-blue-300 hover:bg-blue-50"
                          : "border-slate-100 bg-slate-50 opacity-50 cursor-not-allowed"
                      }`}
                    >
                      <div className="font-medium text-slate-800 text-sm truncate">
                        {product?.product_name || ""}
                      </div>
                      <div className="text-xs text-slate-400">{variant.variant_name}</div>
                      <div className="text-xs text-slate-400">{variant.spec}</div>
                      <div className="flex justify-between items-center mt-2">
                        <span className="font-bold text-blue-600">{thb(avgCostByVariant[variant.variant_id] || 0)}</span>
                        <span className={`text-xs ${stock > 0 ? "text-slate-400" : "text-rose-500"}`}>
                          {selectedWarehouse ? `${stock} ${variant.unit}` : "-"}
                        </span>
                      </div>
                      {inCart && (
                        <div className="mt-2 bg-emerald-100 text-emerald-700 text-xs font-medium rounded-full px-2 py-0.5 text-center">
                          In cart: {inCart.quantity}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm h-fit sticky top-6">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <ShoppingCart className="text-emerald-600" /> Cart ({cart.length})
            </h3>

            {cart.length > 0 ? (
              <div className="space-y-3 max-h-64 overflow-y-auto mb-4">
                {cart.map((item) => (
                  <div key={item.variant_id} className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-slate-800 text-sm truncate">
                        {item.product_name} - {item.variant_name}
                      </div>
                      <div className="text-xs text-slate-400">{thb(item.unitPrice)}/unit</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateQuantity(item.variant_id, -1)}
                        className="p-1 bg-slate-200 rounded-lg hover:bg-slate-300"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-8 text-center font-bold">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.variant_id, 1)}
                        className="p-1 bg-slate-200 rounded-lg hover:bg-slate-300"
                      >
                        <Plus size={14} />
                      </button>
                      <button
                        onClick={() => removeFromCart(item.variant_id)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg ml-2"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400">Cart is empty</div>
            )}

            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Discount (THB)</label>
              <input
                type="number"
                className="w-full px-4 py-2 border border-slate-200 rounded-xl"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
              <textarea
                className="w-full px-4 py-2 border border-slate-200 rounded-xl resize-none"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="border-t pt-4 space-y-2 mb-4">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{thb(cartTotal.subtotal)}</span>
              </div>
              {cartTotal.discount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Discount</span>
                  <span>-{thb(cartTotal.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-slate-800">
                <span>Total</span>
                <span className="text-emerald-600">{thb(cartTotal.total)}</span>
              </div>
            </div>

            <button
              onClick={handleSubmit}
              disabled={submitting || cart.length === 0 || !selectedClinic || !selectedWarehouse}
              className="w-full py-4 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-emerald-200"
            >
              {submitting ? (
                "Submitting..."
              ) : (
                <>
                  <CheckCircle size={20} /> Confirm Order
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
