export const OPENING_STOCK_REASON = "Opening stock"

export function productInsertRow(value) {
  return {
    category_id: value.categoryId,
    name: value.name,
    sku: value.sku,
    quantity: 0,
    unit_cost: value.unitCost ?? value.unitPrice,
    unit_price: value.unitPrice,
    supplier: value.supplier,
    min_stock: value.minStock,
    location: value.location ?? "",
    description: value.description,
  }
}

export function productUpdateRow(value) {
  return {
    category_id: value.categoryId,
    name: value.name,
    sku: value.sku,
    unit_cost: value.unitCost ?? value.unitPrice,
    unit_price: value.unitPrice,
    supplier: value.supplier,
    min_stock: value.minStock,
    location: value.location ?? "",
    description: value.description,
  }
}
