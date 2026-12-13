import assert from "node:assert/strict"
import test from "node:test"
import { buildBookSeries, shiftDate, suggestedReceiveQty } from "./bookSeries.js"

test("suggests the gap to minimum, or one unit if already there", () => {
  assert.equal(suggestedReceiveQty({ quantity: 2, minStock: 10 }), 8)
  assert.equal(suggestedReceiveQty({ quantity: 0, minStock: 5 }), 5)
  assert.equal(suggestedReceiveQty({ quantity: 0, minStock: 0 }), 1)
  assert.equal(suggestedReceiveQty({ quantity: 4, minStock: 4 }), 1)
})

test("rebuilds book value by walking movements backward", () => {
  const products = [
    { id: "a", quantity: 10, unitCost: 2, unitPrice: 5 },
  ]
  const movements = [
    { productId: "a", type: "addition", quantity: 4, date: "2026-12-10" },
    { productId: "a", type: "removal", quantity: 2, date: "2026-12-12" },
  ]
  const series = buildBookSeries(products, movements, { days: 4, asOf: "2026-12-13" })
  assert.deepEqual(series.map((point) => point.date), ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"])
  assert.equal(series[3].units, 10)
  assert.equal(series[3].book, 20)
  assert.equal(series[2].units, 10)
  assert.equal(series[1].units, 12)
  assert.equal(series[0].units, 12)
  assert.equal(series[0].book, 24)
})

test("shiftDate stays on calendar days", () => {
  assert.equal(shiftDate("2026-03-01", -1), "2026-02-28")
})
