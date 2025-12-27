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




