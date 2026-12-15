import assert from "node:assert/strict"
import test from "node:test"
import {
  buildLowStockDigest,
  inferMovementKind,
  movementKindLabel,
  resolveMovementType,
} from "./movements.js"

test("maps kinds to ledger directions", () => {
  assert.equal(resolveMovementType("receipt"), "addition")
  assert.equal(resolveMovementType("sale"), "removal")
  assert.equal(resolveMovementType("return"), "addition")
  assert.equal(resolveMovementType("adjustment_out"), "removal")
})

test("infers kind from legacy movements", () => {
  assert.equal(inferMovementKind({ type: "addition" }), "receipt")
  assert.equal(inferMovementKind({ type: "removal" }), "sale")
  assert.equal(inferMovementKind({ type: "removal", kind: "adjustment_out" }), "adjustment_out")
  assert.equal(movementKindLabel({ type: "addition", kind: "return" }), "Return")
})

test("builds a mailto-ready low-stock digest", () => {
  const digest = buildLowStockDigest([
    { name: "Cable", sku: "ELEC-1", quantity: 2, minStock: 10, supplier: "Tech", location: "A1" },
  ], { businessName: "Desk Co", currency: "USD" })
  assert.match(digest.subject, /Desk Co/)
  assert.match(digest.body, /ELEC-1/)
  assert.match(digest.body, /need 8/)
})
