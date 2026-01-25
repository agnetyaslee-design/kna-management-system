# Stock Variant/Lot Migration Guide

This guide maps the old product-level stock model to the new Product → Variant → Lot model.

## 1) Create Products (parent)
Map each legacy product to a Product document:
- product_id
- product_name
- brand
- category
- regulatory_no
- status

## 2) Create Variants (sellable SKU)
Split each product into sellable variants:
- product_id (ref)
- variant_name
- spec / concentration / size
- unit
- reorder_point
- status

## 3) Create Lots (batch)
For each variant, create lots (required):
- variant_id (ref)
- lot_number
- expire_date
- quantity
- cost_price
- warehouse_location
- import_date

## 4) Variant Stock Summary
Variant stock totals are derived from lots and stored in `kna_variant_stock` per warehouse.

## 5) Movement Log
All actions must create records in `kna_stock_movements`:
- IN / OUT / ADJUST / TRANSFER
- variant_id, lot_id, qty, reference, user_id, timestamp

## 6) Cutover
- Stop writing to legacy collections.
- Verify totals per variant and per warehouse.
- Start using new screens (products/variants, receive stock, orders).

## 7) Post-Migration Checks
- Low stock alerts vs reorder_point
- Expiry alerts (90/60/30 days)
- FIFO consumption in sales/transfer

