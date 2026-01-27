import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentReference,
  type Timestamp,
  type Transaction,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";

export type StockMovementType = "IN" | "OUT" | "ADJUST" | "TRANSFER";
export type ProductStatus = "active" | "inactive";
export type VariantStatus = "active" | "inactive";

export type Product = {
  id: string;
  product_id: string;
  product_name: string;
  brand?: string;
  category?: string;
  regulatory_no?: string;
  status?: ProductStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type Variant = {
  id: string;
  variant_id: string;
  product_id: string;
  variant_name: string;
  spec?: string;
  unit: string;
  reorder_point: number;
  status?: VariantStatus;
  stock_total?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type Lot = {
  id: string;
  lot_id: string;
  variant_id: string;
  lot_number: string;
  expire_date?: string;
  quantity: number;
  cost_price: number;
  warehouse_location: string;
  import_date?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type VariantStock = {
  id: string;
  variant_id: string;
  warehouse_id: string;
  quantity: number;
  updatedAt?: Timestamp;
};

export type Warehouse = {
  id: string;
  name: string;
  location?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type StockMovement = {
  id: string;
  variant_id: string;
  lot_id?: string;
  type: StockMovementType;
  qty: number;
  reference?: string;
  note?: string;
  user_id?: string;
  warehouse_id?: string;
  from_warehouse_id?: string;
  to_warehouse_id?: string;
  timestamp?: Timestamp;
  createdAt?: Timestamp;
  createdBy?: {
    uid: string;
    displayName?: string | null;
    email?: string | null;
  };
};

export type AddProductInput = {
  product_id: string;
  product_name: string;
  brand?: string;
  category?: string;
  regulatory_no?: string;
  status?: ProductStatus;
};

export type AddVariantInput = {
  product_id: string;
  variant_name: string;
  spec?: string;
  unit: string;
  reorder_point?: number;
  status?: VariantStatus;
};

export type AddLotInput = {
  variant_id: string;
  lot_number: string;
  expire_date: string;
  quantity: number;
  cost_price?: number;
  warehouse_location: string;
  import_date?: string;
};

export type ReceiveStockInput = AddLotInput & {
  reference?: string;
  note?: string;
  user: User;
  movementType?: StockMovementType;
};

export type IssueStockInput = {
  variant_id: string;
  warehouse_id: string;
  quantity: number;
  reference?: string;
  note?: string;
  user: User;
  type?: "OUT" | "TRANSFER" | "ADJUST";
  to_warehouse_id?: string;
};

export type AdjustStockInput = {
  variant_id: string;
  warehouse_id: string;
  quantity: number;
  reason: string;
  user: User;
  lot_number?: string;
  expire_date?: string;
  cost_price?: number;
  import_date?: string;
};

export type RecordMovementInput = {
  variant_id: string;
  warehouse_id: string;
  type: StockMovementType;
  quantity: number;
  reference?: string;
  note?: string;
  user: User;
  lot_number?: string;
  expire_date?: string;
  cost_price?: number;
  import_date?: string;
  reason?: string;
  to_warehouse_id?: string;
};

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
  variant_id: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  quantity: number;
  status: "pending" | "completed" | "cancelled";
  note?: string;
  createdAt?: Timestamp;
  createdBy?: {
    uid: string;
    displayName?: string | null;
    email?: string | null;
  };
};

function normalizeId(value: string) {
  return value.trim().toUpperCase();
}

export function variantStockDocId(warehouseId: string, variantId: string) {
  return `${warehouseId}__${variantId}`;
}

export const stockCurrentDocId = variantStockDocId;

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
    },
    { merge: true }
  );
}

export async function addProduct(input: AddProductInput) {
  const productId = normalizeId(input.product_id);
  if (!productId) throw new Error("Product ID is required");
  if (!input.product_name?.trim()) throw new Error("Product name is required");

  const ref = doc(db, COL.products, productId);
  const existing = await getDoc(ref);
  if (existing.exists()) throw new Error(`Product ID "${productId}" already exists`);

  await setDoc(ref, {
    product_id: productId,
    product_name: input.product_name.trim(),
    brand: input.brand?.trim() || "",
    category: input.category?.trim() || "",
    regulatory_no: input.regulatory_no?.trim() || "",
    status: input.status || "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return productId;
}

export async function updateProduct(productId: string, input: Partial<AddProductInput>) {
  const ref = doc(db, COL.products, productId);
  const updates: Record<string, any> = { updatedAt: serverTimestamp() };
  if (input.product_name !== undefined) updates.product_name = input.product_name.trim();
  if (input.brand !== undefined) updates.brand = input.brand.trim();
  if (input.category !== undefined) updates.category = input.category.trim();
  if (input.regulatory_no !== undefined) updates.regulatory_no = input.regulatory_no.trim();
  if (input.status !== undefined) updates.status = input.status;
  await setDoc(ref, updates, { merge: true });
}

export async function deleteProduct(productId: string) {
  const ref = doc(db, COL.products, productId);
  await setDoc(ref, { status: "inactive", updatedAt: serverTimestamp() }, { merge: true });
}

export async function addVariant(input: AddVariantInput) {
  if (!input.product_id?.trim()) throw new Error("Product is required");
  if (!input.variant_name?.trim()) throw new Error("Variant name is required");
  if (!input.unit?.trim()) throw new Error("Unit is required");

  const productRef = doc(db, COL.products, input.product_id);
  const productSnap = await getDoc(productRef);
  if (!productSnap.exists()) throw new Error("Product not found");

  const ref = doc(collection(db, COL.variants));
  await setDoc(ref, {
    variant_id: ref.id,
    product_id: input.product_id,
    variant_name: input.variant_name.trim(),
    spec: input.spec?.trim() || "",
    unit: input.unit.trim(),
    reorder_point: Number.isFinite(input.reorder_point) ? Number(input.reorder_point) : 0,
    status: input.status || "active",
    stock_total: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

export async function updateVariant(variantId: string, input: Partial<AddVariantInput>) {
  const ref = doc(db, COL.variants, variantId);
  const updates: Record<string, any> = { updatedAt: serverTimestamp() };
  if (input.product_id !== undefined) updates.product_id = input.product_id;
  if (input.variant_name !== undefined) updates.variant_name = input.variant_name.trim();
  if (input.spec !== undefined) updates.spec = input.spec.trim();
  if (input.unit !== undefined) updates.unit = input.unit.trim();
  if (input.reorder_point !== undefined) updates.reorder_point = Number(input.reorder_point);
  if (input.status !== undefined) updates.status = input.status;
  await setDoc(ref, updates, { merge: true });
}

export async function deleteVariant(variantId: string) {
  const ref = doc(db, COL.variants, variantId);
  await setDoc(ref, { status: "inactive", updatedAt: serverTimestamp() }, { merge: true });
}

export async function addWarehouse(input: { name: string; location?: string }) {
  if (!input.name?.trim()) throw new Error("Warehouse name is required");

  const ref = await addDoc(collection(db, COL.warehouses), {
    name: input.name.trim(),
    location: input.location?.trim() || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    isActive: true,
  });

  return ref.id;
}

export async function addCategory(input: { name: string; description?: string; color?: string }) {
  if (!input.name?.trim()) throw new Error("Category name is required");

  const ref = await addDoc(collection(db, COL.categories), {
    name: input.name.trim(),
    description: input.description?.trim() || "",
    color: input.color || "#3b82f6",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

export async function updateCategory(id: string, input: { name?: string; description?: string; color?: string }) {
  const ref = doc(db, COL.categories, id);
  const updates: Record<string, any> = { updatedAt: serverTimestamp() };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.description !== undefined) updates.description = input.description.trim();
  if (input.color !== undefined) updates.color = input.color;
  await setDoc(ref, updates, { merge: true });
}

export async function deleteCategory(id: string) {
  const { deleteDoc } = await import("firebase/firestore");
  await deleteDoc(doc(db, COL.categories, id));
}

export async function getLotRefsForFifo(variantId: string, warehouseId: string) {
  const lotQuery = query(
    collection(db, COL.lots),
    where("variant_id", "==", variantId),
    where("warehouse_location", "==", warehouseId),
    orderBy("expire_date", "asc"),
    orderBy("import_date", "asc")
  );
  const snap = await getDocs(lotQuery);
  return snap.docs.map((docSnap) => docSnap.ref);
}

export async function consumeLotsFIFOInTransaction(
  tx: Transaction,
  lotRefs: DocumentReference[],
  input: IssueStockInput
) {
  let remaining = Number(input.quantity);

  const lotSnapshots: Array<{ ref: DocumentReference; id: string; data: Lot }> = [];
  for (const lotInfo of lotRefs) {
    const lotSnap = await tx.get(lotInfo);
    if (!lotSnap.exists()) continue;
    lotSnapshots.push({ ref: lotInfo, id: lotSnap.id, data: lotSnap.data() as Lot });
  }

  const operations: Array<{ ref: DocumentReference; lotId: string; take: number; nextQty: number }> = [];
  for (const lotInfo of lotSnapshots) {
    if (remaining <= 0) break;
    const lotQty = Number(lotInfo.data.quantity || 0);
    if (lotQty <= 0) continue;

    const take = Math.min(lotQty, remaining);
    const nextQty = lotQty - take;
    operations.push({ ref: lotInfo.ref, lotId: lotInfo.id, take, nextQty });
    remaining -= take;
  }

  if (remaining > 0) {
    throw new Error("Insufficient stock in lots");
  }

  for (const op of operations) {
    tx.update(op.ref, {
      quantity: op.nextQty,
      updatedAt: serverTimestamp(),
    });

    const movementRef = doc(collection(db, COL.stockMovements));
    const movementData: Record<string, any> = {
      variant_id: input.variant_id,
      lot_id: op.lotId,
      type: input.type || "OUT",
      qty: op.take,
      reference: input.reference || "",
      note: input.note || "",
      warehouse_id: input.warehouse_id,
      user_id: input.user.uid,
      timestamp: serverTimestamp(),
      createdAt: serverTimestamp(),
      createdBy: {
        uid: input.user.uid,
        displayName: input.user.displayName ?? null,
        email: input.user.email ?? null,
      },
    };
    if (input.type === "TRANSFER") {
      movementData.from_warehouse_id = input.warehouse_id;
      movementData.to_warehouse_id = input.to_warehouse_id || "";
    }
    tx.set(movementRef, movementData);
  }
}

export async function receiveStock(input: ReceiveStockInput) {
  if (!input.variant_id) throw new Error("Variant is required");
  if (!input.warehouse_location) throw new Error("Warehouse is required");
  if (!input.lot_number?.trim()) throw new Error("Lot number is required");
  if (!input.expire_date?.trim()) throw new Error("Expire date is required");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) throw new Error("Quantity must be > 0");

  const lotRef = doc(collection(db, COL.lots));
  const variantRef = doc(db, COL.variants, input.variant_id);
  const stockRef = doc(db, COL.variantStock, variantStockDocId(input.warehouse_location, input.variant_id));
  const movementRef = doc(collection(db, COL.stockMovements));

  await runTransaction(db, async (tx) => {
    const variantSnap = await tx.get(variantRef);
    if (!variantSnap.exists()) throw new Error("Variant not found");

    tx.set(lotRef, {
      lot_id: lotRef.id,
      variant_id: input.variant_id,
      lot_number: input.lot_number.trim(),
      expire_date: input.expire_date.trim(),
      quantity: Number(input.quantity),
      cost_price: Number.isFinite(input.cost_price) ? Number(input.cost_price) : 0,
      warehouse_location: input.warehouse_location,
      import_date: input.import_date?.trim() || new Date().toISOString().slice(0, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(
      stockRef,
      {
        variant_id: input.variant_id,
        warehouse_id: input.warehouse_location,
        quantity: increment(Number(input.quantity)),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(
      variantRef,
      {
        stock_total: increment(Number(input.quantity)),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    const movementType = input.movementType || "IN";
    tx.set(movementRef, {
      variant_id: input.variant_id,
      lot_id: lotRef.id,
      type: movementType,
      qty: Number(input.quantity),
      reference: input.reference || "",
      note: input.note || "",
      warehouse_id: input.warehouse_location,
      user_id: input.user.uid,
      timestamp: serverTimestamp(),
      createdAt: serverTimestamp(),
      createdBy: {
        uid: input.user.uid,
        displayName: input.user.displayName ?? null,
        email: input.user.email ?? null,
      },
    });
  });

  return lotRef.id;
}

export async function issueStockFIFO(input: IssueStockInput) {
  if (!input.variant_id) throw new Error("Variant is required");
  if (!input.warehouse_id) throw new Error("Warehouse is required");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) throw new Error("Quantity must be > 0");

  const stockRef = doc(db, COL.variantStock, variantStockDocId(input.warehouse_id, input.variant_id));
  const variantRef = doc(db, COL.variants, input.variant_id);
  const lotRefs = await getLotRefsForFifo(input.variant_id, input.warehouse_id);

  await runTransaction(db, async (tx) => {
    await consumeLotsFIFOInTransaction(tx, lotRefs, input);

    tx.set(
      stockRef,
      {
        variant_id: input.variant_id,
        warehouse_id: input.warehouse_id,
        quantity: increment(-Number(input.quantity)),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    if (input.type !== "TRANSFER") {
      tx.set(
        variantRef,
        {
          stock_total: increment(-Number(input.quantity)),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  });
}

export async function adjustStock(input: AdjustStockInput) {
  if (!input.reason?.trim()) throw new Error("Adjustment reason is required");
  const qty = Number(input.quantity);
  if (!Number.isFinite(qty) || qty === 0) throw new Error("Adjustment quantity must be non-zero");

  if (qty > 0) {
    const lotNumber = input.lot_number?.trim() || `ADJ-${new Date().toISOString().replace(/[:.]/g, "-")}`;
    if (!input.expire_date?.trim()) throw new Error("Expire date is required for positive adjustment");
    await receiveStock({
      variant_id: input.variant_id,
      lot_number: lotNumber,
      expire_date: input.expire_date,
      quantity: qty,
      cost_price: input.cost_price,
      warehouse_location: input.warehouse_id,
      import_date: input.import_date,
      reference: "ADJUST",
      note: input.reason,
      user: input.user,
      movementType: "ADJUST",
    });
    return;
  }

  await issueStockFIFO({
    variant_id: input.variant_id,
    warehouse_id: input.warehouse_id,
    quantity: Math.abs(qty),
    reference: "ADJUST",
    note: input.reason,
    user: input.user,
    type: "ADJUST",
  });
}

export async function transferStock(input: {
  variant_id: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  quantity: number;
  note?: string;
  user: User;
}) {
  const qty = Number(input.quantity);
  if (!input.variant_id) throw new Error("Variant is required");
  if (!input.from_warehouse_id) throw new Error("Source warehouse is required");
  if (!input.to_warehouse_id) throw new Error("Destination warehouse is required");
  if (input.from_warehouse_id === input.to_warehouse_id) throw new Error("Warehouses must be different");
  if (!Number.isFinite(qty) || qty <= 0) throw new Error("Quantity must be > 0");

  const fromStockRef = doc(
    db,
    COL.variantStock,
    variantStockDocId(input.from_warehouse_id, input.variant_id)
  );
  const toStockRef = doc(
    db,
    COL.variantStock,
    variantStockDocId(input.to_warehouse_id, input.variant_id)
  );
  const transferRef = doc(collection(db, COL.stockTransfers));

  const lotRefs = await getLotRefsForFifo(input.variant_id, input.from_warehouse_id);

  await runTransaction(db, async (tx) => {
    let remaining = qty;

    const lotSnapshots: Array<{ ref: DocumentReference; id: string; data: Lot }> = [];
    for (const lotInfo of lotRefs) {
      const lotSnap = await tx.get(lotInfo);
      if (!lotSnap.exists()) continue;
      lotSnapshots.push({ ref: lotInfo, id: lotSnap.id, data: lotSnap.data() as Lot });
    }

    const operations: Array<{
      ref: DocumentReference;
      data: Lot;
      take: number;
      nextQty: number;
      destLotRef: DocumentReference;
      movementRef: DocumentReference;
    }> = [];

    for (const lotInfo of lotSnapshots) {
      if (remaining <= 0) break;
      const lotQty = Number(lotInfo.data.quantity || 0);
      if (lotQty <= 0) continue;

      const take = Math.min(lotQty, remaining);
      const nextQty = lotQty - take;
      operations.push({
        ref: lotInfo.ref,
        data: lotInfo.data,
        take,
        nextQty,
        destLotRef: doc(collection(db, COL.lots)),
        movementRef: doc(collection(db, COL.stockMovements)),
      });
      remaining -= take;
    }

    if (remaining > 0) throw new Error("Insufficient stock in lots");

    for (const op of operations) {
      tx.update(op.ref, {
        quantity: op.nextQty,
        updatedAt: serverTimestamp(),
      });

      tx.set(op.destLotRef, {
        lot_id: op.destLotRef.id,
        variant_id: input.variant_id,
        lot_number: op.data.lot_number,
        expire_date: op.data.expire_date || "",
        quantity: op.take,
        cost_price: Number(op.data.cost_price || 0),
        warehouse_location: input.to_warehouse_id,
        import_date: op.data.import_date || new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(op.movementRef, {
        variant_id: input.variant_id,
        lot_id: op.destLotRef.id,
        type: "TRANSFER",
        qty: op.take,
        reference: `TRANSFER-${transferRef.id.slice(0, 8)}`,
        note: input.note || "",
        warehouse_id: input.from_warehouse_id,
        from_warehouse_id: input.from_warehouse_id,
        to_warehouse_id: input.to_warehouse_id,
        user_id: input.user.uid,
        timestamp: serverTimestamp(),
        createdAt: serverTimestamp(),
        createdBy: {
          uid: input.user.uid,
          displayName: input.user.displayName ?? null,
          email: input.user.email ?? null,
        },
      });
    }

    tx.set(
      fromStockRef,
      {
        variant_id: input.variant_id,
        warehouse_id: input.from_warehouse_id,
        quantity: increment(-qty),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(
      toStockRef,
      {
        variant_id: input.variant_id,
        warehouse_id: input.to_warehouse_id,
        quantity: increment(qty),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(transferRef, {
      variant_id: input.variant_id,
      from_warehouse_id: input.from_warehouse_id,
      to_warehouse_id: input.to_warehouse_id,
      quantity: qty,
      status: "completed",
      note: input.note?.trim() || "",
      createdAt: serverTimestamp(),
      createdBy: {
        uid: input.user.uid,
        displayName: input.user.displayName ?? null,
        email: input.user.email ?? null,
      },
    });
  });

  return transferRef.id;
}

export async function recordStockMovement(input: RecordMovementInput) {
  if (input.type === "IN") {
    return receiveStock({
      variant_id: input.variant_id,
      lot_number: input.lot_number || "",
      expire_date: input.expire_date || "",
      quantity: input.quantity,
      cost_price: input.cost_price,
      warehouse_location: input.warehouse_id,
      import_date: input.import_date,
      reference: input.reference,
      note: input.note,
      user: input.user,
    });
  }
  if (input.type === "OUT") {
    return issueStockFIFO({
      variant_id: input.variant_id,
      warehouse_id: input.warehouse_id,
      quantity: input.quantity,
      reference: input.reference,
      note: input.note,
      user: input.user,
      type: "OUT",
    });
  }
  if (input.type === "TRANSFER") {
    if (!input.to_warehouse_id) throw new Error("Destination warehouse is required");
    return transferStock({
      variant_id: input.variant_id,
      from_warehouse_id: input.warehouse_id,
      to_warehouse_id: input.to_warehouse_id,
      quantity: input.quantity,
      note: input.note,
      user: input.user,
    });
  }
  if (input.type === "ADJUST") {
    return adjustStock({
      variant_id: input.variant_id,
      warehouse_id: input.warehouse_id,
      quantity: input.quantity,
      reason: input.reason || input.note || "",
      user: input.user,
      lot_number: input.lot_number,
      expire_date: input.expire_date,
      cost_price: input.cost_price,
      import_date: input.import_date,
    });
  }
}

export async function updateProductStatus(productId: string, status: ProductStatus) {
  const ref = doc(db, COL.products, productId);
  await updateDoc(ref, { status, updatedAt: serverTimestamp() });
}
