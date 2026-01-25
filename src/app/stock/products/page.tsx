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
  addProduct,
  addVariant,
  deleteProduct,
  deleteVariant,
  receiveStock,
  updateProduct,
  updateVariant,
  type Product,
  type Variant,
  type VariantStock,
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
  PackagePlus,
  Layers,
} from "lucide-react";

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

export default function ProductsPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [showProductModal, setShowProductModal] = useState(false);
  const [showVariantModal, setShowVariantModal] = useState(false);
  const [showReceiveModal, setShowReceiveModal] = useState(false);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [receiveVariant, setReceiveVariant] = useState<Variant | null>(null);

  const [productForm, setProductForm] = useState({
    product_id: "",
    product_name: "",
    brand: "",
    category: "",
    regulatory_no: "",
    status: "active" as "active" | "inactive",
  });

  const [variantForm, setVariantForm] = useState({
    product_id: "",
    variant_name: "",
    spec: "",
    unit: "",
    reorder_point: "0",
    status: "active" as "active" | "inactive",
  });

  const [receiveForm, setReceiveForm] = useState({
    warehouse_location: "",
    lot_number: "",
    expire_date: "",
    quantity: "",
    cost_price: "",
    import_date: "",
    reference: "",
    note: "",
  });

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

    const unsubWarehouses = onSnapshot(
      collection(db, COL.warehouses),
      (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
    );

    return () => {
      unsubProducts();
      unsubVariants();
      unsubStock();
      unsubWarehouses();
    };
  }, [user, can]);

  const productById = useMemo(() => {
    const m: Record<string, Product> = {};
    for (const p of products) m[p.product_id || p.id] = p;
    return m;
  }, [products]);

  const stockByVariant = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const row of variantStock) {
      if (!row.variant_id) continue;
      totals[row.variant_id] = (totals[row.variant_id] ?? 0) + (row.quantity || 0);
    }
    return totals;
  }, [variantStock]);

  const filteredVariants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return variants;
    return variants.filter((v) => {
      const product = productById[v.product_id];
      return (
        v.variant_name.toLowerCase().includes(q) ||
        v.spec?.toLowerCase().includes(q) ||
        product?.product_name?.toLowerCase().includes(q) ||
        product?.product_id?.toLowerCase().includes(q)
      );
    });
  }, [variants, productById, searchQuery]);

  const openAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      product_id: "",
      product_name: "",
      brand: "",
      category: "",
      regulatory_no: "",
      status: "active",
    });
    setShowProductModal(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      product_id: product.product_id,
      product_name: product.product_name,
      brand: product.brand || "",
      category: product.category || "",
      regulatory_no: product.regulatory_no || "",
      status: (product.status as "active" | "inactive") || "active",
    });
    setShowProductModal(true);
  };

  const openAddVariant = (productId?: string) => {
    setEditingVariant(null);
    setVariantForm({
      product_id: productId || "",
      variant_name: "",
      spec: "",
      unit: "",
      reorder_point: "0",
      status: "active",
    });
    setShowVariantModal(true);
  };

  const openEditVariant = (variant: Variant) => {
    setEditingVariant(variant);
    setVariantForm({
      product_id: variant.product_id,
      variant_name: variant.variant_name,
      spec: variant.spec || "",
      unit: variant.unit,
      reorder_point: String(variant.reorder_point || 0),
      status: (variant.status as "active" | "inactive") || "active",
    });
    setShowVariantModal(true);
  };

  const openReceiveStock = (variant: Variant) => {
    setReceiveVariant(variant);
    setReceiveForm({
      warehouse_location: warehouses[0]?.id || "",
      lot_number: "",
      expire_date: "",
      quantity: "",
      cost_price: "",
      import_date: "",
      reference: "",
      note: "",
    });
    setShowReceiveModal(true);
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.product_id, {
          product_name: productForm.product_name,
          brand: productForm.brand,
          category: productForm.category,
          regulatory_no: productForm.regulatory_no,
          status: productForm.status,
        });
        setNotice({ type: "success", text: "Product updated" });
      } else {
        await addProduct({
          product_id: productForm.product_id,
          product_name: productForm.product_name,
          brand: productForm.brand,
          category: productForm.category,
          regulatory_no: productForm.regulatory_no,
          status: productForm.status,
        });
        setNotice({ type: "success", text: "Product created" });
      }
      setShowProductModal(false);
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Product save failed" });
    }
  };

  const handleVariantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      if (editingVariant) {
        await updateVariant(editingVariant.variant_id, {
          product_id: variantForm.product_id,
          variant_name: variantForm.variant_name,
          spec: variantForm.spec,
          unit: variantForm.unit,
          reorder_point: Number(variantForm.reorder_point),
          status: variantForm.status,
        });
        setNotice({ type: "success", text: "Variant updated" });
      } else {
        await addVariant({
          product_id: variantForm.product_id,
          variant_name: variantForm.variant_name,
          spec: variantForm.spec,
          unit: variantForm.unit,
          reorder_point: Number(variantForm.reorder_point),
          status: variantForm.status,
        });
        setNotice({ type: "success", text: "Variant created" });
      }
      setShowVariantModal(false);
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Variant save failed" });
    }
  };

  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !receiveVariant) return;
    setNotice(null);

    try {
      await receiveStock({
        variant_id: receiveVariant.variant_id,
        warehouse_location: receiveForm.warehouse_location,
        lot_number: receiveForm.lot_number,
        expire_date: receiveForm.expire_date,
        quantity: Number(receiveForm.quantity),
        cost_price: Number(receiveForm.cost_price || 0),
        import_date: receiveForm.import_date,
        reference: receiveForm.reference,
        note: receiveForm.note,
        user,
      });
      setNotice({ type: "success", text: "Stock received" });
      setShowReceiveModal(false);
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Receive stock failed" });
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!confirm(`Disable product "${product.product_name}"?`)) return;
    try {
      await deleteProduct(product.product_id);
      setNotice({ type: "success", text: "Product disabled" });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Delete failed" });
    }
  };

  const handleDeleteVariant = async (variant: Variant) => {
    if (!confirm(`Disable variant "${variant.variant_name}"?`)) return;
    try {
      await deleteVariant(variant.variant_id);
      setNotice({ type: "success", text: "Variant disabled" });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Delete failed" });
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
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/stock">
              <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                <ArrowLeft size={20} className="text-slate-600" />
              </button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <Package className="text-blue-600" /> Products & Variants
              </h1>
              <p className="text-slate-500 text-sm mt-1">{variants.length} variants</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {can("stock", "create") && (
              <button
                onClick={openAddProduct}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-blue-200 hover:bg-blue-700"
              >
                <Plus size={18} /> Add Product
              </button>
            )}
            {can("stock", "create") && (
              <button
                onClick={() => openAddVariant()}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-emerald-200 hover:bg-emerald-700"
              >
                <Layers size={18} /> Add Variant
              </button>
            )}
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

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-wrap gap-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Search product or variant..."
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVariants.map((variant) => {
            const product = productById[variant.product_id];
            const qty = stockByVariant[variant.variant_id] ?? 0;
            const isLow = (variant.reorder_point || 0) > 0 && qty <= (variant.reorder_point || 0);

            return (
              <div
                key={variant.variant_id}
                className={`group bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all ${
                  isLow ? "border-rose-200 bg-rose-50/50" : "border-slate-100"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs text-slate-400">{product?.product_id}</div>
                    <h3 className="font-bold text-slate-800 mt-1">{variant.variant_name}</h3>
                    <div className="text-sm text-slate-500 mt-1">{product?.product_name || "-"}</div>
                    <div className="text-xs text-slate-500 mt-2 space-y-1">
                      <div>Spec: {variant.spec || "-"}</div>
                      <div>Unit: {variant.unit}</div>
                    </div>
                  </div>
                  {isLow && (
                    <div className="bg-rose-100 text-rose-600 p-2 rounded-lg">LOW</div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="text-xs text-slate-400">Stock</div>
                    <div className={`font-bold ${isLow ? "text-rose-600" : "text-slate-800"}`}>
                      {num(qty)} {variant.unit}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="text-xs text-slate-400">Reorder</div>
                    <div className="font-bold text-slate-800">{num(variant.reorder_point || 0)}</div>
                  </div>
                </div>

                <div className="flex gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                  {can("stock", "create") && (
                    <button
                      onClick={() => openReceiveStock(variant)}
                      className="flex-1 py-2 bg-emerald-50 text-emerald-600 rounded-xl text-sm font-medium hover:bg-emerald-100 flex items-center justify-center gap-2"
                    >
                      <PackagePlus size={14} /> Receive
                    </button>
                  )}
                  {can("stock", "update") && (
                    <button
                      onClick={() => openEditVariant(variant)}
                      className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100"
                    >
                      <Edit size={14} />
                    </button>
                  )}
                  {can("stock", "delete") && (
                    <button
                      onClick={() => handleDeleteVariant(variant)}
                      className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {filteredVariants.length === 0 && (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-slate-100">
            <h3 className="text-lg font-bold text-slate-700 mb-2">No variants found</h3>
            <p className="text-slate-500 text-sm">Try another search or add a variant.</p>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-800">Products</h2>
            {can("stock", "create") && (
              <button
                onClick={openAddProduct}
                className="flex items-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-xl text-sm font-medium hover:bg-blue-100"
              >
                <Plus size={16} /> Add Product
              </button>
            )}
          </div>

          <div className="space-y-3">
            {products.map((product) => (
              <div
                key={product.product_id}
                className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 p-4 bg-slate-50 rounded-xl"
              >
                <div>
                  <div className="text-xs text-slate-400">{product.product_id}</div>
                  <div className="font-semibold text-slate-800">{product.product_name}</div>
                  <div className="text-sm text-slate-500">{product.brand || ""}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {can("stock", "create") && (
                    <button
                      onClick={() => openAddVariant(product.product_id)}
                      className="px-3 py-2 bg-emerald-50 text-emerald-600 rounded-xl text-sm font-medium hover:bg-emerald-100"
                    >
                      Add Variant
                    </button>
                  )}
                  {can("stock", "update") && (
                    <button
                      onClick={() => openEditProduct(product)}
                      className="px-3 py-2 bg-blue-50 text-blue-600 rounded-xl text-sm font-medium hover:bg-blue-100"
                    >
                      Edit
                    </button>
                  )}
                  {can("stock", "delete") && (
                    <button
                      onClick={() => handleDeleteProduct(product)}
                      className="px-3 py-2 bg-rose-50 text-rose-600 rounded-xl text-sm font-medium hover:bg-rose-100"
                    >
                      Disable
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {showProductModal && can("stock", "create") && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-800">
                  {editingProduct ? "Edit Product" : "Add Product"}
                </h3>
                <button onClick={() => setShowProductModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleProductSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Product ID</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingProduct}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 font-mono disabled:bg-slate-100"
                    value={productForm.product_id}
                    onChange={(e) => setProductForm({ ...productForm, product_id: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={productForm.product_name}
                    onChange={(e) => setProductForm({ ...productForm, product_name: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Brand</label>
                    <input
                      type="text"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={productForm.brand}
                      onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                    <input
                      type="text"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={productForm.category}
                      onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Regulatory No.</label>
                  <input
                    type="text"
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={productForm.regulatory_no}
                    onChange={(e) => setProductForm({ ...productForm, regulatory_no: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                  <select
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={productForm.status}
                    onChange={(e) => setProductForm({ ...productForm, status: e.target.value as "active" | "inactive" })}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200"
                >
                  {editingProduct ? "Save" : "Create"}
                </button>
              </form>
            </div>
          </div>
        )}

        {showVariantModal && can("stock", "create") && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-800">
                  {editingVariant ? "Edit Variant" : "Add Variant"}
                </h3>
                <button onClick={() => setShowVariantModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleVariantSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Product</label>
                  <select
                    required
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={variantForm.product_id}
                    onChange={(e) => setVariantForm({ ...variantForm, product_id: e.target.value })}
                  >
                    <option value="">-- Select Product --</option>
                    {products.map((p) => (
                      <option key={p.product_id} value={p.product_id}>
                        {p.product_id} - {p.product_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Variant Name</label>
                  <input
                    type="text"
                    required
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={variantForm.variant_name}
                    onChange={(e) => setVariantForm({ ...variantForm, variant_name: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Spec / Size</label>
                    <input
                      type="text"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={variantForm.spec}
                      onChange={(e) => setVariantForm({ ...variantForm, spec: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Unit</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={variantForm.unit}
                      onChange={(e) => setVariantForm({ ...variantForm, unit: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Reorder Point</label>
                    <input
                      type="number"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={variantForm.reorder_point}
                      onChange={(e) => setVariantForm({ ...variantForm, reorder_point: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                    <select
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={variantForm.status}
                      onChange={(e) => setVariantForm({ ...variantForm, status: e.target.value as "active" | "inactive" })}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200"
                >
                  {editingVariant ? "Save" : "Create"}
                </button>
              </form>
            </div>
          </div>
        )}

        {showReceiveModal && receiveVariant && can("stock", "create") && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <PackagePlus className="text-emerald-600" size={20} /> Receive Stock
                </h3>
                <button onClick={() => setShowReceiveModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={20} />
                </button>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 mb-4">
                <div className="text-xs text-slate-400">{productById[receiveVariant.product_id]?.product_name}</div>
                <div className="font-bold text-slate-800">{receiveVariant.variant_name}</div>
                <div className="text-sm text-slate-500">{receiveVariant.spec}</div>
              </div>

              <form onSubmit={handleReceiveSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Warehouse</label>
                  <select
                    required
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={receiveForm.warehouse_location}
                    onChange={(e) => setReceiveForm({ ...receiveForm, warehouse_location: e.target.value })}
                  >
                    <option value="">-- Select Warehouse --</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Lot Number</label>
                  <input
                    type="text"
                    required
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={receiveForm.lot_number}
                    onChange={(e) => setReceiveForm({ ...receiveForm, lot_number: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Expire Date</label>
                    <input
                      type="date"
                      required
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={receiveForm.expire_date}
                      onChange={(e) => setReceiveForm({ ...receiveForm, expire_date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Import Date</label>
                    <input
                      type="date"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={receiveForm.import_date}
                      onChange={(e) => setReceiveForm({ ...receiveForm, import_date: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Quantity</label>
                    <input
                      type="number"
                      required
                      min="1"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={receiveForm.quantity}
                      onChange={(e) => setReceiveForm({ ...receiveForm, quantity: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Cost Price</label>
                    <input
                      type="number"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={receiveForm.cost_price}
                      onChange={(e) => setReceiveForm({ ...receiveForm, cost_price: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Reference</label>
                  <input
                    type="text"
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={receiveForm.reference}
                    onChange={(e) => setReceiveForm({ ...receiveForm, reference: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Note</label>
                  <textarea
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 resize-none"
                    rows={2}
                    value={receiveForm.note}
                    onChange={(e) => setReceiveForm({ ...receiveForm, note: e.target.value })}
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200"
                >
                  Receive Stock
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
