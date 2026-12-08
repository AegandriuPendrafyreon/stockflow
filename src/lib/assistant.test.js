import assert from "node:assert/strict"
import test from "node:test"
import { askAssistant, openingBrief } from "./assistant.js"

const products = [
  { id: "1", name: "HDMI Cable 6ft", sku: "ELEC-1005", categoryId: "c1", categoryName: "Electronics", quantity: 3, unitPrice: 10, supplier: "TechSource", minStock: 12, status: "low", inventoryValue: 30, description: "" },
  { id: "2", name: "USB-C Cable 6ft", sku: "ELEC-1002", categoryId: "c1", categoryName: "Electronics", quantity: 0, unitPrice: 10, supplier: "TechSource", minStock: 4, status: "out", inventoryValue: 0, description: "" },
  { id: "3", name: "Hardcover Notebook", sku: "OFF-2004", categoryId: "c2", categoryName: "Office Supplies", quantity: 20, unitPrice: 5, supplier: "PaperCo", minStock: 4, status: "in", inventoryValue: 100, description: "" },
]

const snapshot = {
  products,
  categories: [
    { id: "c1", name: "Electronics" },
    { id: "c2", name: "Office Supplies" },
  ],
  movements: [
    { id: "m1", productId: "3", productName: "Hardcover Notebook", sku: "OFF-2004", type: "addition", quantity: 5, reason: "Delivery", date: "2026-12-01" },
  ],
  settings: { businessName: "North Desk", currency: "USD" },
}

test("opening brief uses live totals", () => {
  const brief = openingBrief(snapshot)
  assert.match(brief.reply, /\$130\.00/)
  assert.match(brief.reply, /3 products/)
  assert.match(brief.reply, /attention/)
})

test("reorder answer lists the shortfall and does not invent a product", () => {
  const result = askAssistant("what should I reorder?", snapshot)
  assert.match(result.reply, /HDMI Cable 6ft/)
  assert.match(result.reply, /USB-C Cable 6ft/)
  assert.match(result.reply, /short 9/)
  assert.doesNotMatch(result.reply, /Notebook/)
  assert.equal(result.pending, null)
})

test("showing low stock opens the filtered inventory", () => {
  const result = askAssistant("show low stock", snapshot)
  assert.equal(result.actions.some((action) => action.type === "navigate" && action.page === "inventory"), true)
  assert.equal(result.actions.some((action) => action.type === "filter" && action.patch.status === "low"), true)
  assert.doesNotMatch(result.reply, /USB-C/)
})

test("names one product from its SKU", () => {
  const result = askAssistant("how is OFF-2004 doing?", snapshot)
  assert.match(result.reply, /Hardcover Notebook/)
  assert.match(result.reply, /PaperCo/)
  assert.match(result.reply, /\$5\.00/)
})

test("a removal larger than stock is refused", () => {
  const result = askAssistant("remove 10 HDMI Cable", snapshot)
  assert.match(result.reply, /Only 3/)
  assert.equal(result.pending, null)
})

test("a clear receipt waits for confirmation", () => {
  const result = askAssistant("add 2 OFF-2004 because a delivery arrived", snapshot)
  assert.equal(result.pending?.type, "addition")
  assert.equal(result.pending?.quantity, 2)
  assert.equal(result.pending?.productId, "3")
  const confirmed = askAssistant("yes", snapshot, { pending: result.pending })
  assert.equal(confirmed.confirmPending, true)
  assert.equal(confirmed.pending.productId, "3")
})

test("cancel drops a pending movement", () => {
  const result = askAssistant("cancel", snapshot, { pending: { productId: "3" } })
  assert.match(result.reply, /Nothing was recorded/)
  assert.equal(result.pending, null)
})

test("empty catalog does not invent totals", () => {
  const result = askAssistant("what's the inventory worth?", { products: [], categories: [], movements: [], settings: { currency: "USD", businessName: "Empty" } })
  assert.match(result.reply, /empty/)
  assert.doesNotMatch(result.reply, /\$/)
})
