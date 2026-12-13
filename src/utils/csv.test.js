import assert from "node:assert/strict"
import test from "node:test"
import { parseCsv, parseProductCsv, toCsv } from "./csv.js"

test("round-trips quotes and commas", () => {
  const csv = toCsv([
    ["name", "note"],
    ["Cable, 6ft", 'He said "hi"'],
  ])
  const rows = parseCsv(csv)
  assert.deepEqual(rows[1], ["Cable, 6ft", 'He said "hi"'])
})

test("reads a product sheet and reports a missing column", () => {
  const parsed = parseProductCsv("name,sku,category,quantity,unit_price,supplier,min_stock\nLamp,HOME-1,Home,2,9.50,BrightHome,1\n")
  assert.equal(parsed.error, "")
  assert.equal(parsed.rows[0].sku, "HOME-1")
  assert.equal(parsed.rows[0].unitPrice, "9.50")
  assert.equal(parsed.rows[0].unitCost, "9.50")

  const missing = parseProductCsv("name,sku\nLamp,HOME-1\n")
  assert.match(missing.error, /Missing columns/)
})
