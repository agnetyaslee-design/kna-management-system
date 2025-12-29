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
import { stockCurrentDocId } from "@/lib/stockService";

export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid";

export type OrderItem = {
  productId: string;
  productName: string;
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
  if (!input.clinicId) throw new Error("กรุณาเลือกคลินิก");
  if (!input.items?.length) throw new Error("กรุณาเพิ่มสินค้าอย่างน้อย 1 รายการ");
  if (!input.warehouseId) throw new Error("กรุณาเลือกคลัง");

  const subtotal = input.items.reduce((sum, item) => sum + item.total, 0);
  const discount = input.discount || 0;
  const total = subtotal - discount;

  const orderNumber = generateOrderNumber();

  // Use transaction to create order and update stock
  const orderRef = doc(collection(db, COL.orders));

  await runTransaction(db, async (tx) => {
    // Check stock availability for all items
    for (const item of input.items) {
      const stockId = stockCurrentDocId(input.warehouseId, item.productId);
      const stockRef = doc(db, COL.stockCurrent, stockId);
      const stockSnap = await tx.get(stockRef);
      const currentQty = stockSnap.exists() ? Number(stockSnap.data().quantity ?? 0) : 0;

      if (currentQty < item.quantity) {
        throw new Error(`สต็อก "${item.productName}" ไม่พอ (มี ${currentQty} ต้องการ ${item.quantity})`);
      }
    }

    // Deduct stock for each item
    for (const item of input.items) {
      const stockId = stockCurrentDocId(input.warehouseId, item.productId);
      const stockRef = doc(db, COL.stockCurrent, stockId);

      tx.update(stockRef, {
        quantity: increment(-item.quantity),
        updatedAt: serverTimestamp(),
      });

      // Create stock movement record
      const movementRef = doc(collection(db, COL.stockMovements));
      tx.set(movementRef, {
        productId: item.productId,
        warehouseId: input.warehouseId,
        type: "OUT",
        quantity: item.quantity,
        reference: orderNumber,
        note: `ออเดอร์ ${orderNumber} - ${input.clinicName}`,
        createdAt: serverTimestamp(),
        createdBy: {
          uid: input.user.uid,
          displayName: input.user.displayName ?? null,
          email: input.user.email ?? null,
        },
      });
    }

    // Create order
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
      // Marketing tracking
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

    // Update campaign stats if order came from marketing
    if (input.campaignId) {
      const campaignRef = doc(db, COL.marketingCampaigns, input.campaignId);
      tx.update(campaignRef, {
        orders: increment(1),
        revenue: increment(total),
        updatedAt: serverTimestamp(),
      });
    }

    // Update clinic stats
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
    pending: "รอยืนยัน",
    confirmed: "ยืนยันแล้ว",
    processing: "กำลังจัดเตรียม",
    shipped: "จัดส่งแล้ว",
    delivered: "ส่งถึงแล้ว",
    cancelled: "ยกเลิก",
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
    unpaid: "ยังไม่ชำระ",
    partial: "ชำระบางส่วน",
    paid: "ชำระแล้ว",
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




