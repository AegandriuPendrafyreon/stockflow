import { lineValue, todayInputValue } from "./format.js"

export function shiftDate(iso, days) {
  const [year, month, day] = String(iso).split("-").map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  const monthText = String(date.getMonth() + 1).padStart(2, "0")
  const dayText = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${monthText}-${dayText}`
}

export function suggestedReceiveQty(product) {
  const onHand = Number(product.quantity) || 0
  const minimum = Number(product.minStock) || 0
  const gap = Math.max(minimum - onHand, 0)
  if (gap > 0) return gap
  if (onHand <= 0) return Math.max(minimum, 1)
  return 1
}

export function buildBookSeries(products, movements, { days = 30, asOf } = {}) {
  const end = asOf || todayInputValue()
  const start = shiftDate(end, -(Math.max(days, 1) - 1))
  const qty = new Map(products.map((product) => [product.id, product.quantity]))
  const cost = new Map(products.map((product) => [product.id, Number(product.unitCost ?? product.unitPrice) || 0]))

  const byDate = new Map()
  for (const movement of movements) {
    if (!movement.productId || !qty.has(movement.productId)) continue
    const list = byDate.get(movement.date) || []
    list.push(movement)
    byDate.set(movement.date, list)
  }

  function snapshot(date) {
    let units = 0
    let book = 0
    for (const [id, quantity] of qty) {
      const count = Math.max(0, quantity)
      units += count
      book += lineValue(count, cost.get(id) || 0)
    }
    return { date, units, book: Math.round(book * 100) / 100 }
  }

  const points = []
  for (let date = end; date >= start; date = shiftDate(date, -1)) {
    points.push(snapshot(date))
    for (const movement of byDate.get(date) || []) {
      const current = qty.get(movement.productId) ?? 0
      const next = movement.type === "addition" ? current - movement.quantity : current + movement.quantity
      qty.set(movement.productId, next)
    }
    if (date === start) break
  }

  return points.reverse()
}
