import { lineValue } from "./format.js"
import { inferMovementKind, movementKind, resolveMovementType } from "./movements.js"

export const CURRENCIES = [
  { code: "USD", label: "USD — US Dollar" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "GBP", label: "GBP — British Pound" },
  { code: "CAD", label: "CAD — Canadian Dollar" },
  { code: "AUD", label: "AUD — Australian Dollar" },
]

export const STATUS_LABELS = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
}

export function getStockStatus(product) {
  if (product.quantity <= 0) return "out"
  if (product.quantity <= product.minStock) return "low"
  return "in"
}

export function matchesStatus(product, status) {
  if (status === "attention") return product.status === "low" || product.status === "out"
  if (!status || status === "all") return true
  return product.status === status
}

export function parseWholeNumber(value) {
  const text = String(value ?? "").trim()
  if (!/^\d+$/.test(text)) return null
  const number = Number(text)
  if (!Number.isSafeInteger(number)) return null
  return number
}

export function parsePrice(value) {
  const text = String(value ?? "").trim()
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
  return Number(text)
}

export function parseDateInput(value) {
  const text = String(value ?? "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null
  const [year, month, day] = text.split("-").map(Number)
  if (year < 2000 || year > 2100) return null
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return text
}

function hasErrors(errors) {
  return Object.keys(errors).length > 0
}

export function validateProduct(draft, products, editingId) {
  const errors = {}
  const name = String(draft.name ?? "").trim()
  const sku = String(draft.sku ?? "").trim()
  const supplier = String(draft.supplier ?? "").trim()
  const location = String(draft.location ?? "").trim()
  const description = String(draft.description ?? "").trim()

  if (!name) errors.name = "Enter a product name."
  else if (name.length > 80) errors.name = "Use 80 characters or fewer."

  if (!sku) errors.sku = "Enter a SKU."
  else if (sku.length > 40) errors.sku = "Use 40 characters or fewer."
  else if (products.some((product) => product.sku.toLowerCase() === sku.toLowerCase() && product.id !== editingId)) {
    errors.sku = "Another product already uses this SKU."
  }

  if (!draft.categoryId) errors.categoryId = "Choose a category."

  const quantity = parseWholeNumber(draft.quantity)
  if (quantity === null) errors.quantity = "Enter a whole number, 0 or higher."
  else if (quantity > 1000000) errors.quantity = "Enter a quantity of 1,000,000 or less."

  const unitPrice = parsePrice(draft.unitPrice)
  if (unitPrice === null) errors.unitPrice = "Enter a selling price with up to two decimal places, such as 12.50."
  else if (unitPrice > 1000000) errors.unitPrice = "Enter a selling price of 1,000,000 or less."

  const costSource = draft.unitCost === undefined || String(draft.unitCost).trim() === "" ? draft.unitPrice : draft.unitCost
  const unitCost = parsePrice(costSource)
  if (unitCost === null) errors.unitCost = "Enter a cost with up to two decimal places, such as 8.25."
  else if (unitCost > 1000000) errors.unitCost = "Enter a cost of 1,000,000 or less."

  if (!supplier) errors.supplier = "Enter a supplier."
  else if (supplier.length > 80) errors.supplier = "Use 80 characters or fewer."

  if (location.length > 80) errors.location = "Use 80 characters or fewer."

  const minStock = parseWholeNumber(draft.minStock)
  if (minStock === null) errors.minStock = "Enter a whole number, 0 or higher."
  else if (minStock > 1000000) errors.minStock = "Enter a minimum of 1,000,000 or less."

  if (description.length > 280) errors.description = "Use 280 characters or fewer."

  return {
    errors,
    value: hasErrors(errors) ? null : { name, sku, supplier, location, description, categoryId: draft.categoryId, quantity, unitCost, unitPrice, minStock },
  }
}

export function getNextQuantity(product, type, quantity) {
  if (!product || quantity === null || quantity <= 0) return null
  if (type === "addition") return product.quantity + quantity
  if (type === "removal" && quantity <= product.quantity) return product.quantity - quantity
  return null
}

export function validateMovement(draft, products) {
  const errors = {}
  const product = products.find((item) => item.id === draft.productId)
  if (!product) errors.productId = "Choose a product."

  const kindId = draft.kind || inferMovementKind({ type: draft.type, kind: draft.kind })
  const kind = movementKind(kindId)
  const type = resolveMovementType(kindId, draft.type)
  if (!kind || (type !== "addition" && type !== "removal")) errors.kind = "Choose a movement type."

  const quantity = parseWholeNumber(draft.quantity)
  if (quantity === null || quantity === 0) errors.quantity = "Enter a whole number greater than 0."
  else if (quantity > 1000000) errors.quantity = "Enter a quantity of 1,000,000 or less."
  else if (product && type === "removal" && quantity > product.quantity) {
    errors.quantity = product.quantity === 0
      ? "This product is already out of stock."
      : `Only ${product.quantity} on hand. Enter ${product.quantity} or less.`
  }

  const date = parseDateInput(draft.date)
  if (!date) errors.date = "Choose a valid date."

  const reason = String(draft.reason ?? "").trim()
  if (!reason) errors.reason = "Enter a reason for this movement."
  else if (reason.length > 160) errors.reason = "Use 160 characters or fewer."

  const nextQuantity = !hasErrors(errors) ? getNextQuantity(product, type, quantity) : null

  return {
    errors,
    value: hasErrors(errors) ? null : { product, type, kind: kindId, quantity, date, reason, nextQuantity },
  }
}

export function validateCategory(draft, categories, editingId) {
  const errors = {}
  const name = String(draft.name ?? "").trim()
  const description = String(draft.description ?? "").trim()

  if (!name) errors.name = "Enter a category name."
  else if (name.length > 40) errors.name = "Use 40 characters or fewer."
  else if (categories.some((category) => category.name.toLowerCase() === name.toLowerCase() && category.id !== editingId)) {
    errors.name = "A category with this name already exists."
  }

  if (description.length > 160) errors.description = "Use 160 characters or fewer."

  return {
    errors,
    value: hasErrors(errors) ? null : { name, description },
  }
}

export function validateSettings(draft) {
  const errors = {}
  const businessName = String(draft.businessName ?? "").trim()
  if (!businessName) errors.businessName = "Enter a business name."
  else if (businessName.length > 60) errors.businessName = "Use 60 characters or fewer."
  if (!CURRENCIES.some((item) => item.code === draft.currency)) errors.currency = "Choose a currency."
  const lowStockDigest = draft.lowStockDigest !== false
  return {
    errors,
    value: hasErrors(errors) ? null : { businessName, currency: draft.currency, lowStockDigest },
  }
}

export function buildProducts(products, categories) {
  const names = new Map(categories.map((category) => [category.id, category.name]))
  return products
    .map((product) => {
      const unitPrice = Number(product.unitPrice) || 0
      const unitCost = product.unitCost == null ? unitPrice : Number(product.unitCost) || 0
      const inventoryValue = lineValue(product.quantity, unitCost)
      const retailValue = lineValue(product.quantity, unitPrice)
      return {
        ...product,
        unitCost,
        unitPrice,
        location: product.location ?? "",
        description: product.description ?? "",
        categoryName: names.get(product.categoryId) ?? "Uncategorized",
        status: getStockStatus(product),
        inventoryValue,
        retailValue,
        unitMargin: Math.round((unitPrice - unitCost) * 100) / 100,
        lineMargin: Math.round((retailValue - inventoryValue) * 100) / 100,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function buildStats(products) {
  const lowStock = products.filter((product) => product.status === "low").length
  const outOfStock = products.filter((product) => product.status === "out").length
  const totalValue = Math.round(products.reduce((sum, product) => sum + product.inventoryValue, 0) * 100) / 100
  const retailValue = Math.round(products.reduce((sum, product) => sum + product.retailValue, 0) * 100) / 100
  const totalUnits = products.reduce((sum, product) => sum + product.quantity, 0)
  return {
    totalProducts: products.length,
    totalValue,
    retailValue,
    spread: Math.round((retailValue - totalValue) * 100) / 100,
    lowStock,
    outOfStock,
    inStock: products.length - lowStock - outOfStock,
    totalUnits,
    supplierCount: new Set(products.map((product) => product.supplier)).size,
  }
}

export function buildCategorySummaries(categories, products) {
  const totalValue = products.reduce((sum, product) => sum + product.inventoryValue, 0)
  return categories
    .map((category) => {
      const items = products.filter((product) => product.categoryId === category.id)
      const value = Math.round(items.reduce((sum, product) => sum + product.inventoryValue, 0) * 100) / 100
      const units = items.reduce((sum, product) => sum + product.quantity, 0)
      const share = totalValue === 0 ? 0 : (value / totalValue) * 100
      return { ...category, productCount: items.length, units, value, share }
    })
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
}

export function buildAlerts(products) {
  return products
    .filter((product) => product.status === "low" || product.status === "out")
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "out" ? -1 : 1
      return a.quantity - b.quantity || a.name.localeCompare(b.name)
    })
}

export function shortfall(product) {
  return Math.max(product.minStock - product.quantity, 0)
}

export function describeMovementProduct(movement, products) {
  const product = products.find((item) => item.id === movement.productId)
  if (product) return { name: product.name, sku: product.sku, deleted: false }
  return { name: movement.productName, sku: movement.sku, deleted: true }
}
