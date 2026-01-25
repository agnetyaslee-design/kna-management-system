import type { Variant, VariantStock, StockMovement } from "@/lib/stockService";

export function sumStockByVariant(variantStock: VariantStock[]) {
  const totals: Record<string, number> = {};
  for (const row of variantStock) {
    if (!row.variant_id) continue;
    const qty = Number(row.quantity ?? 0);
    totals[row.variant_id] = (totals[row.variant_id] ?? 0) + (Number.isFinite(qty) ? qty : 0);
  }
  return totals;
}

export function computeLowStock(variants: Variant[], stockByVariant: Record<string, number>) {
  return variants
    .map((v) => {
      const qty = stockByVariant[v.variant_id] ?? 0;
      return { variant: v, quantity: qty };
    })
    .filter(({ variant, quantity }) => Number(variant.reorder_point ?? 0) > 0 && Number(quantity) <= Number(variant.reorder_point ?? 0))
    .sort((a, b) => a.quantity - b.quantity);
}

export function computeTopOutVariants(movements: StockMovement[], topN = 10) {
  const totals: Record<string, number> = {};
  for (const m of movements) {
    if (m.type !== "OUT") continue;
    const qty = Number(m.qty ?? 0);
    if (!Number.isFinite(qty)) continue;
    totals[m.variant_id] = (totals[m.variant_id] ?? 0) + qty;
  }
  return Object.entries(totals)
    .map(([variantId, quantity]) => ({ variantId, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, topN);
}

export function computeTopRequesters(movements: StockMovement[], topN = 10) {
  const totals: Record<string, { uid: string; name: string; quantity: number }> = {};
  for (const m of movements) {
    if (m.type !== "OUT") continue;
    const uid = m.createdBy?.uid;
    if (!uid) continue;
    const qty = Number(m.qty ?? 0);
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
