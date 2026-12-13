import assert from "node:assert/strict"
import test from "node:test"
import { productInsertRow, productUpdateRow } from "./productWrite.js"

const sample = {
  categoryId: "cat",
  name: "Cable",
  sku: "ELEC-1",
  quantity: 12,
  unitCost: 2.8,
  unitPrice: 4.5,
  supplier: "TechSource",
  minStock: 2,
  description: "",
}

test("a new product is stored at zero so opening stock is a movement", () => {
  assert.equal(productInsertRow(sample).quantity, 0)
})

test("editing a product cannot send a new quantity", () => {
  const row = productUpdateRow(sample)
  assert.equal(Object.hasOwn(row, "quantity"), false)
  assert.equal(row.unit_price, 4.5)
  assert.equal(row.unit_cost, 2.8)
})
