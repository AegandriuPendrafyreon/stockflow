export const MOVEMENT_KINDS = [
  { id: "receipt", type: "addition", label: "Receipt", hint: "Purchase or stock received" },
  { id: "sale", type: "removal", label: "Sale", hint: "Stock sold or issued out" },
  { id: "return", type: "addition", label: "Return", hint: "Customer or unused stock returned" },
  { id: "adjustment_in", type: "addition", label: "Adjustment (+)", hint: "Count correction upward" },
  { id: "adjustment_out", type: "removal", label: "Adjustment (−)", hint: "Count correction downward" },
]

const KIND_BY_ID = Object.fromEntries(MOVEMENT_KINDS.map((kind) => [kind.id, kind]))

export function movementKind(id) {
  return KIND_BY_ID[id] || null
}

export function resolveMovementType(kindId, fallbackType) {
  return movementKind(kindId)?.type || fallbackType
}

export function inferMovementKind(movement) {
  if (movement?.kind && KIND_BY_ID[movement.kind]) return movement.kind
  return movement?.type === "removal" ? "sale" : "receipt"
}

export function movementKindLabel(movement) {
  return movementKind(inferMovementKind(movement))?.label
    || (movement?.type === "removal" ? "Removal" : "Addition")
}

export function defaultReasonForKind(kindId) {
  const kind = movementKind(kindId)
  if (!kind) return ""
  if (kindId === "receipt") return "Purchase received"
  if (kindId === "sale") return "Sale"
  if (kindId === "return") return "Stock returned"
  if (kindId === "adjustment_in") return "Inventory adjustment (+)"
  if (kindId === "adjustment_out") return "Inventory adjustment (−)"
  return kind.label
}

export function buildLowStockDigest(alerts, { businessName = "StockFlow", currency = "USD" } = {}) {
  const lines = alerts.map((product) => {
    const needed = Math.max(product.minStock - product.quantity, 0)
    return `${product.name} (${product.sku}) · on hand ${product.quantity} · min ${product.minStock} · need ${needed} · ${product.supplier}${product.location ? ` · ${product.location}` : ""}`
  })
  const subject = `${businessName}: ${alerts.length} low-stock item${alerts.length === 1 ? "" : "s"}`
  const body = [
    `${businessName} low-stock digest`,
    `Currency: ${currency}`,
    "",
    ...lines,
    "",
    "Open Reorder in StockFlow to receive purchases onto the ledger.",
  ].join("\n")
  return { subject, body, lines }
}

export function digestMailto(alerts, options) {
  const { subject, body } = buildLowStockDigest(alerts, options)
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

const DIGEST_KEY = "stockflow.digest.seen"

export function digestSeenToday() {
  try {
    return localStorage.getItem(DIGEST_KEY) === new Date().toISOString().slice(0, 10)
  } catch {
    return false
  }
}

export function markDigestSeenToday() {
  try {
    localStorage.setItem(DIGEST_KEY, new Date().toISOString().slice(0, 10))
  } catch {
    /* ignore */
  }
}
