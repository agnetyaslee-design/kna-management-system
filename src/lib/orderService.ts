import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  updateDoc,
  increment,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import {
  getLotRefsForFifo,
  variantStockDocId,
} from "@/lib/stockService";
import type { Lot } from "@/lib/stockService";

export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid";

export type OrderItem = {
  variant_id: string;
  variant_name: string;
  product_id?: string;
  product_name?: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

export type Order = {
  id: string;
  orderNumber: string;
  clinicId: string;
  clinicName: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  salesRepId?: string;
  salesRepName?: string;
  warehouseId: string;
  shippingAddress?: string;
  trackingNumber?: string;
  notes?: string;
  // Marketing tracking
  campaignId?: string;
  campaignName?: string;
  leadId?: string;
  orderedAt?: Timestamp;
  shippedAt?: Timestamp;
  deliveredAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  createdBy?: {
    uid: string;
    displayName?: string | null;
    email?: string | null;
  };
};

export type CreateOrderInput = {
  clinicId: string;
  clinicName: string;
  items: OrderItem[];
  discount?: number;
  warehouseId: string;
  salesRepId?: string;
  salesRepName?: string;
  shippingAddress?: string;
  notes?: string;
  user: User;
  // Marketing tracking
  campaignId?: string;
  campaignName?: string;
  leadId?: string;
};

function generateOrderNumber(): string {
  const now = new Date();
  const year = now.getFullYear().toString().slice(-2);
  const month = (now.getMonth() + 1).toString().padStart(2, "0");
  const day = now.getDate().toString().padStart(2, "0");
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
  return `KNA-${year}${month}${day}-${random}`;
}

export async function createOrder(input: CreateOrderInput) {
  if (!input.clinicId) throw new Error("Clinic is required");
  if (!input.items?.length) throw new Error("At least 1 item is required");
  if (!input.warehouseId) throw new Error("Warehouse is required");

  const subtotal = input.items.reduce((sum, item) => sum + item.total, 0);
  const discount = input.discount || 0;
  const total = subtotal - discount;

  const orderNumber = generateOrderNumber();
  const orderRef = doc(collection(db, COL.orders));

  const lotRefsByVariant: Record<string, Awaited<ReturnType<typeof getLotRefsForFifo>>> = {};
  for (const item of input.items) {
    if (!item.variant_id) throw new Error("Variant is required");
    lotRefsByVariant[item.variant_id] = await getLotRefsForFifo(item.variant_id, input.warehouseId);
  }

  await runTransaction(db, async (tx) => {
    const lotState = new Map<
      string,
      { ref: ReturnType<typeof doc>; id: string; data: Lot; qty: number }
    >();

    for (const item of input.items) {
      const lotRefs = lotRefsByVariant[item.variant_id] || [];
      for (const lotRef of lotRefs) {
        const key = lotRef.path;
        if (lotState.has(key)) continue;
        const snap = await tx.get(lotRef);
        if (!snap.exists()) continue;
        const data = snap.data() as Lot;
        lotState.set(key, {
          ref: lotRef,
          id: snap.id,
          data,
          qty: Number(data.quantity || 0),
        });
      }
    }

    const lotFinalQty = new Map<string, number>();
    const movementOps: Array<{ ref: ReturnType<typeof doc>; data: Record<string, any> }> = [];
    const qtyByVariant: Record<string, number> = {};

    for (const item of input.items) {
      let remaining = Number(item.quantity);
      const lotRefs = lotRefsByVariant[item.variant_id] || [];

      for (const lotRef of lotRefs) {
        if (remaining <= 0) break;
        const state = lotState.get(lotRef.path);
        if (!state) continue;
        const currentQty = lotFinalQty.has(lotRef.path) ? lotFinalQty.get(lotRef.path)! : state.qty;
        if (currentQty <= 0) continue;

        const take = Math.min(currentQty, remaining);
        const nextQty = currentQty - take;
        lotFinalQty.set(lotRef.path, nextQty);

        const movementRef = doc(collection(db, COL.stockMovements));
        movementOps.push({
          ref: movementRef,
          data: {
            variant_id: item.variant_id,
            lot_id: state.id,
            type: "OUT",
            qty: take,
            reference: orderNumber,
            note: `ORDER ${orderNumber} - ${input.clinicName}`,
            warehouse_id: input.warehouseId,
            user_id: input.user.uid,
            timestamp: serverTimestamp(),
            createdAt: serverTimestamp(),
            createdBy: {
              uid: input.user.uid,
              displayName: input.user.displayName ?? null,
              email: input.user.email ?? null,
            },
          },
        });

        remaining -= take;
      }

      if (remaining > 0) throw new Error("Insufficient stock in lots");
      qtyByVariant[item.variant_id] = (qtyByVariant[item.variant_id] || 0) + Number(item.quantity);
    }

    for (const [key, finalQty] of lotFinalQty.entries()) {
      const state = lotState.get(key);
      if (!state) continue;
      if (state.qty === finalQty) continue;
      tx.update(state.ref, {
        quantity: finalQty,
        updatedAt: serverTimestamp(),
      });
    }

    for (const op of movementOps) {
      tx.set(op.ref, op.data);
    }

    for (const [variantId, totalQty] of Object.entries(qtyByVariant)) {
      const variantStockRef = doc(db, COL.variantStock, variantStockDocId(input.warehouseId, variantId));
      tx.set(
        variantStockRef,
        {
          variant_id: variantId,
          warehouse_id: input.warehouseId,
          quantity: increment(-totalQty),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      const variantRef = doc(db, COL.variants, variantId);
      tx.set(
        variantRef,
        {
          stock_total: increment(-totalQty),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    tx.set(orderRef, {
      orderNumber,
      clinicId: input.clinicId,
      clinicName: input.clinicName,
      items: input.items,
      subtotal,
      discount,
      total,
      status: "pending" as OrderStatus,
      paymentStatus: "unpaid" as PaymentStatus,
      paidAmount: 0,
      salesRepId: input.salesRepId || "",
      salesRepName: input.salesRepName || "",
      warehouseId: input.warehouseId,
      shippingAddress: input.shippingAddress || "",
      notes: input.notes || "",
      campaignId: input.campaignId || null,
      campaignName: input.campaignName || null,
      leadId: input.leadId || null,
      orderedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: {
        uid: input.user.uid,
        displayName: input.user.displayName ?? null,
        email: input.user.email ?? null,
      },
    });

    if (input.campaignId) {
      const campaignRef = doc(db, COL.marketingCampaigns, input.campaignId);
      tx.update(campaignRef, {
        orders: increment(1),
        revenue: increment(total),
        updatedAt: serverTimestamp(),
      });
    }

    const clinicRef = doc(db, COL.clinics, input.clinicId);
    tx.update(clinicRef, {
      totalOrders: increment(1),
      totalRevenue: increment(total),
      lastOrderAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return { id: orderRef.id, orderNumber };
}

export async function updateOrderStatus(orderId: string, status: OrderStatus, extras?: { trackingNumber?: string }) {
  const ref = doc(db, COL.orders, orderId);
  const updates: Record<string, any> = {
    status,
    updatedAt: serverTimestamp(),
  };

  if (status === "shipped") {
    updates.shippedAt = serverTimestamp();
    if (extras?.trackingNumber) updates.trackingNumber = extras.trackingNumber;
  }
  if (status === "delivered") {
    updates.deliveredAt = serverTimestamp();
  }

  await updateDoc(ref, updates);
}

export async function updatePaymentStatus(orderId: string, paymentStatus: PaymentStatus, paidAmount?: number) {
  const ref = doc(db, COL.orders, orderId);
  await updateDoc(ref, {
    paymentStatus,
    ...(paidAmount !== undefined ? { paidAmount } : {}),
    updatedAt: serverTimestamp(),
  });
}

export function getOrderStatusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    pending: "Pending",
    confirmed: "Confirmed",
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
  };
  return labels[status] || status;
}

export function getOrderStatusColor(status: OrderStatus): string {
  const colors: Record<OrderStatus, string> = {
    pending: "bg-yellow-100 text-yellow-800",
    confirmed: "bg-blue-100 text-blue-800",
    processing: "bg-purple-100 text-purple-800",
    shipped: "bg-indigo-100 text-indigo-800",
    delivered: "bg-green-100 text-green-800",
    cancelled: "bg-red-100 text-red-800",
  };
  return colors[status] || "bg-gray-100 text-gray-800";
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  const labels: Record<PaymentStatus, string> = {
    unpaid: "Unpaid",
    partial: "Partial",
    paid: "Paid",
  };
  return labels[status] || status;
}

export function getPaymentStatusColor(status: PaymentStatus): string {
  const colors: Record<PaymentStatus, string> = {
    unpaid: "bg-red-100 text-red-800",
    partial: "bg-yellow-100 text-yellow-800",
    paid: "bg-green-100 text-green-800",
  };
  return colors[status] || "bg-gray-100 text-gray-800";
}
