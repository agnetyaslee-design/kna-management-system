import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";

export type StockMovementType = "IN" | "OUT" | "ADJUST";

export type Product = {
  id: string;
  code: string;
  name: string;
  category?: string;
  unit: string;
  costPrice: number;
  minStock: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type Warehouse = {
  id: string;
  name: string;
  location?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type StockCurrent = {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  updatedAt?: Timestamp;
};

export type StockMovement = {
  id: string;
  productId: string;
  warehouseId: string;
  type: StockMovementType;
  quantity: number;
  reference?: string;
  note?: string;
  createdAt?: Timestamp;
  createdBy?: {
    uid: string;
    displayName?: string | null;
    email?: string | null;
  };
};

export type AddProductInput = {
  code: string;
  name: string;
  category?: string;
  unit: string;
  costPrice?: number;
  minStock?: number;
};

export type AddWarehouseInput = {
  name: string;
  location?: string;
};

export type RecordMovementInput = {
  productId: string;
  warehouseId: string;
  type: StockMovementType;
  quantity: number;
  reference?: string;
  note?: string;
  user: User;
};

function normalizeProductCode(code: string) {
  return code.trim().toUpperCase();
}

export function stockCurrentDocId(warehouseId: string, productId: string) {
  return `${warehouseId}__${productId}`;
}

export async function upsertKnaUser(user: User) {
  const ref = doc(db, COL.users, user.uid);
  await setDoc(
    ref,
    {
      uid: user.uid,
      displayName: user.displayName ?? null,
      email: user.email ?? null,
      photoURL: user.photoURL ?? null,
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      role: "staff",
    },
    { merge: true },
  );
}

export async function addProduct(input: AddProductInput) {
  const code = normalizeProductCode(input.code);
  if (!code) throw new Error("กรุณาใส่รหัสสินค้า");
  if (!input.name?.trim()) throw new Error("กรุณาใส่ชื่อสินค้า");
  if (!input.unit?.trim()) throw new Error("กรุณาใส่หน่วย");

  const ref = doc(db, COL.products, code);
  const existing = await getDoc(ref);
  if (existing.exists()) throw new Error(`รหัสสินค้า "${code}" ถูกใช้แล้ว`);

  await setDoc(ref, {
    code,
    name: input.name.trim(),
    category: input.category?.trim() || "",
    unit: input.unit.trim(),
    costPrice: Number.isFinite(input.costPrice) ? Number(input.costPrice) : 0,
    minStock: Number.isFinite(input.minStock) ? Number(input.minStock) : 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    isActive: true,
  });

  return code;
}

export async function addWarehouse(input: AddWarehouseInput) {
  if (!input.name?.trim()) throw new Error("กรุณาใส่ชื่อคลัง");

  const ref = await addDoc(collection(db, COL.warehouses), {
    name: input.name.trim(),
    location: input.location?.trim() || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    isActive: true,
  });

  return ref.id;
}

export async function recordStockMovement(input: RecordMovementInput) {
  const { productId, warehouseId, type } = input;
  const qty = Number(input.quantity);
  if (!productId) throw new Error("กรุณาเลือกสินค้า");
  if (!warehouseId) throw new Error("กรุณาเลือกคลัง");
  if (!["IN", "OUT", "ADJUST"].includes(type)) throw new Error("ประเภทไม่ถูกต้อง");
  if (!Number.isFinite(qty) || qty === 0) throw new Error("จำนวนต้องเป็นตัวเลข และห้ามเป็น 0");
  if (type !== "ADJUST" && qty < 0) throw new Error("IN/OUT ต้องเป็นจำนวนบวก");

  const stockId = stockCurrentDocId(warehouseId, productId);
  const stockRef = doc(db, COL.stockCurrent, stockId);
  const movementRef = doc(collection(db, COL.stockMovements));

  await runTransaction(db, async (tx) => {
    const stockSnap = await tx.get(stockRef);
    const currentQty = stockSnap.exists() ? Number(stockSnap.data().quantity ?? 0) : 0;

    let nextQty = currentQty;
    if (type === "IN") nextQty = currentQty + qty;
    if (type === "OUT") nextQty = currentQty - qty;
    if (type === "ADJUST") nextQty = currentQty + qty;

    if (!Number.isFinite(nextQty)) throw new Error("คำนวณสต็อกไม่สำเร็จ");
    if (nextQty < 0) throw new Error("สต็อกไม่พอ");

    tx.set(
      stockRef,
      {
        productId,
        warehouseId,
        quantity: nextQty,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    tx.set(movementRef, {
      productId,
      warehouseId,
      type,
      quantity: qty,
      reference: input.reference?.trim() || "",
      note: input.note?.trim() || "",
      createdAt: serverTimestamp(),
      createdBy: {
        uid: input.user.uid,
        displayName: input.user.displayName ?? null,
        email: input.user.email ?? null,
      },
    });
  });

  return movementRef.id;
}

// ============ NEW FUNCTIONS ============

// Category Type
export type Category = {
  id: string;
  name: string;
  description?: string;
  color?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

// Stock Transfer Type
export type StockTransfer = {
  id: string;
  productId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  status: 'pending' | 'completed' | 'cancelled';
  note?: string;
  createdAt?: Timestamp;
  createdBy?: {
    uid: string;
    displayName?: string | null;
    email?: string | null;
  };
};

// Add Category
export async function addCategory(input: { name: string; description?: string; color?: string }) {
  if (!input.name?.trim()) throw new Error("กรุณาใส่ชื่อหมวดหมู่");

  const ref = await addDoc(collection(db, COL.categories), {
    name: input.name.trim(),
    description: input.description?.trim() || "",
    color: input.color || "#3b82f6",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

// Update Category
export async function updateCategory(id: string, input: { name?: string; description?: string; color?: string }) {
  const ref = doc(db, COL.categories, id);
  const updates: any = { updatedAt: serverTimestamp() };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.description !== undefined) updates.description = input.description.trim();
  if (input.color !== undefined) updates.color = input.color;

  await setDoc(ref, updates, { merge: true });
}

// Delete Category
export async function deleteCategory(id: string) {
  const { deleteDoc } = await import("firebase/firestore");
  await deleteDoc(doc(db, COL.categories, id));
}

// Update Product
export async function updateProduct(id: string, input: Partial<AddProductInput>) {
  const ref = doc(db, COL.products, id);
  const updates: any = { updatedAt: serverTimestamp() };

  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.category !== undefined) updates.category = input.category.trim();
  if (input.unit !== undefined) updates.unit = input.unit.trim();
  if (input.costPrice !== undefined) updates.costPrice = Number(input.costPrice);
  if (input.minStock !== undefined) updates.minStock = Number(input.minStock);

  await setDoc(ref, updates, { merge: true });
}

// Delete Product (soft delete)
export async function deleteProduct(id: string) {
  const ref = doc(db, COL.products, id);
  await setDoc(ref, { isActive: false, updatedAt: serverTimestamp() }, { merge: true });
}

// Transfer Stock Between Warehouses
export async function transferStock(input: {
  productId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  note?: string;
  user: User;
}) {
  const { productId, fromWarehouseId, toWarehouseId, quantity, user } = input;

  if (!productId) throw new Error("กรุณาเลือกสินค้า");
  if (!fromWarehouseId) throw new Error("กรุณาเลือกคลังต้นทาง");
  if (!toWarehouseId) throw new Error("กรุณาเลือกคลังปลายทาง");
  if (fromWarehouseId === toWarehouseId) throw new Error("คลังต้นทางและปลายทางต้องไม่เหมือนกัน");
  if (!quantity || quantity <= 0) throw new Error("จำนวนต้องมากกว่า 0");

  const fromStockId = stockCurrentDocId(fromWarehouseId, productId);
  const toStockId = stockCurrentDocId(toWarehouseId, productId);
  const fromStockRef = doc(db, COL.stockCurrent, fromStockId);
  const toStockRef = doc(db, COL.stockCurrent, toStockId);
  const transferRef = doc(collection(db, COL.stockTransfers));

  await runTransaction(db, async (tx) => {
    // Check source stock
    const fromSnap = await tx.get(fromStockRef);
    const fromQty = fromSnap.exists() ? Number(fromSnap.data().quantity ?? 0) : 0;

    if (fromQty < quantity) throw new Error(`สต็อกไม่พอ (มี ${fromQty} ต้องการ ${quantity})`);

    // Get destination stock
    const toSnap = await tx.get(toStockRef);
    const toQty = toSnap.exists() ? Number(toSnap.data().quantity ?? 0) : 0;

    // Update source (decrease)
    tx.set(fromStockRef, {
      productId,
      warehouseId: fromWarehouseId,
      quantity: fromQty - quantity,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    // Update destination (increase)
    tx.set(toStockRef, {
      productId,
      warehouseId: toWarehouseId,
      quantity: toQty + quantity,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    // Create transfer record
    tx.set(transferRef, {
      productId,
      fromWarehouseId,
      toWarehouseId,
      quantity,
      status: 'completed',
      note: input.note?.trim() || "",
      createdAt: serverTimestamp(),
      createdBy: {
        uid: user.uid,
        displayName: user.displayName ?? null,
        email: user.email ?? null,
      },
    });

    // Create movement records for audit trail
    const outRef = doc(collection(db, COL.stockMovements));
    const inRef = doc(collection(db, COL.stockMovements));

    tx.set(outRef, {
      productId,
      warehouseId: fromWarehouseId,
      type: "OUT",
      quantity,
      reference: `TRANSFER-${transferRef.id.slice(0, 8)}`,
      note: `โอนไป ${toWarehouseId}`,
      createdAt: serverTimestamp(),
      createdBy: { uid: user.uid, displayName: user.displayName, email: user.email },
    });

    tx.set(inRef, {
      productId,
      warehouseId: toWarehouseId,
      type: "IN",
      quantity,
      reference: `TRANSFER-${transferRef.id.slice(0, 8)}`,
      note: `รับจาก ${fromWarehouseId}`,
      createdAt: serverTimestamp(),
      createdBy: { uid: user.uid, displayName: user.displayName, email: user.email },
    });
  });

  return transferRef.id;
}

