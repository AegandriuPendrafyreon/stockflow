import assert from "node:assert/strict"
import test from "node:test"
import { validateMovement, validateProduct } from "./inventory.js"

const products = [
  { id: "p1", name: "Cable", sku: "ELEC-1", quantity: 4, categoryId: "c1", unitPrice: 2, supplier: "TechSource", minStock: 1, description: "" },
]

const validProduct = {
  name: "Lamp",
  sku: "HOME-1",
  categoryId: "c1",
  quantity: "3",
  unitPrice: "12.50",
  supplier: "BrightHome",
  minStock: "1",
  description: "",
}

test("accepts a product with whole quantity and a two-decimal price", () => {
  const result = validateProduct(validProduct, products)
  assert.equal(result.value.quantity, 3)
  assert.equal(result.value.unitPrice, 12.5)
  assert.equal(result.value.unitCost, 12.5)
})

test("keeps cost separate from selling price", () => {
  const result = validateProduct({ ...validProduct, unitCost: "8.25" }, products)
  assert.equal(result.value.unitCost, 8.25)
  assert.equal(result.value.unitPrice, 12.5)
})

test("rejects a duplicate SKU", () => {
  const result = validateProduct({ ...validProduct, sku: "elec-1" }, products)
  assert.equal(result.value, null)
  assert.match(result.errors.sku, /already uses this SKU/)
})

test("rejects a removal larger than the quantity on hand", () => {
  const result = validateMovement({
    productId: "p1",
    kind: "sale",
    quantity: "5",
    date: "2026-12-07",
    reason: "Sale",
  }, products)
  assert.equal(result.value, null)
  assert.match(result.errors.quantity, /Only 4 on hand/)
})

test("accepts a typed sale that stays within the quantity on hand", () => {
  const result = validateMovement({
    productId: "p1",
    kind: "sale",
    quantity: "4",
    date: "2026-12-07",
    reason: "Sale",
  }, products)
  assert.equal(result.value.nextQuantity, 0)
  assert.equal(result.value.kind, "sale")
  assert.equal(result.value.type, "removal")
})

test("accepts a receipt kind as an addition", () => {
  const result = validateMovement({
    productId: "p1",
    kind: "receipt",
    quantity: "2",
    date: "2026-12-07",
    reason: "Purchase received",
  }, products)
  assert.equal(result.value.type, "addition")
  assert.equal(result.value.nextQuantity, 6)
})
