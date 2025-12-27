import type { Product, StockCurrent, StockMovement } from "@/lib/stockService";

export function sumStockByProduct(stockCurrent: StockCurrent[]) {
  const totals: Record<string, number> = {};
  for (const row of stockCurrent) {
    if (!row.productId) continue;
    const qty = Number(row.quantity ?? 0);
    totals[row.productId] = (totals[row.productId] ?? 0) + (Number.isFinite(qty) ? qty : 0);
  }
  return totals;
}

export function computeLowStock(products: Product[], stockByProduct: Record<string, number>) {
  return products
    .map((p) => {
      const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
      return { product: p, quantity: qty };
    })
    .filter(({ product, quantity }) => Number(product.minStock ?? 0) > 0 && Number(quantity) <= Number(product.minStock ?? 0))
    .sort((a, b) => a.quantity - b.quantity);
}

export function computeTotalValue(products: Product[], stockByProduct: Record<string, number>) {
  let total = 0;
  for (const p of products) {
    const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
    const cost = Number(p.costPrice ?? 0);
    if (!Number.isFinite(cost)) continue;
    total += Number(qty) * cost;
  }
  return total;
}

export function computeTopOutProducts(movements: StockMovement[], topN = 10) {
  const totals: Record<string, number> = {};
  for (const m of movements) {
    if (m.type !== "OUT") continue;
    const qty = Number(m.quantity ?? 0);
    if (!Number.isFinite(qty)) continue;
    totals[m.productId] = (totals[m.productId] ?? 0) + qty;
  }
  return Object.entries(totals)
    .map(([productId, quantity]) => ({ productId, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, topN);
}

export function computeTopRequesters(movements: StockMovement[], topN = 10) {
  const totals: Record<string, { uid: string; name: string; quantity: number }> = {};
  for (const m of movements) {
    if (m.type !== "OUT") continue;
    const uid = m.createdBy?.uid;
    if (!uid) continue;
    const qty = Number(m.quantity ?? 0);
    if (!Number.isFinite(qty)) continue;

    const name = (m.createdBy?.displayName || m.createdBy?.email || uid).toString();
    const existing = totals[uid];
    if (!existing) {
      totals[uid] = { uid, name, quantity: qty };
    } else {
      existing.quantity += qty;
    }
  }
  return Object.values(totals)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, topN);
}


