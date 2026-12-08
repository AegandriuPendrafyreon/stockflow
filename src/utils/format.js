export function lineValue(quantity, unitPrice) {
  return Math.round(quantity * unitPrice * 100) / 100
}

export function formatMoney(amount, currency = "USD") {
  const value = Number.isFinite(amount) ? amount : 0
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(value)
  } catch {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(value)
  }
}

export function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value)
}

export function formatDate(isoDate) {
  const [year, month, day] = String(isoDate).split("-").map(Number)
  if (!year || !month || !day) return isoDate
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function formatLongDate(date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  })
}

export function todayInputValue() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

export function formatShare(share) {
  return `${share.toFixed(1)}%`
}
