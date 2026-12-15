import { formatDate, formatMoney, formatNumber, todayInputValue } from "../utils/format.js"
import { buildAlerts, buildCategorySummaries, buildStats, shortfall, STATUS_LABELS } from "../utils/inventory.js"

const PAGES = [
  { id: "dashboard", phrases: ["dashboard", "home", "overview"] },
  { id: "inventory", phrases: ["inventory", "products", "catalog"] },
  { id: "reorder", phrases: ["reorder", "restock", "purchase list"] },
  { id: "categories", phrases: ["categories", "category list"] },
  { id: "movements", phrases: ["movements", "movement history", "stock history", "activity"] },
  { id: "reports", phrases: ["reports", "report", "valuation"] },
  { id: "settings", phrases: ["settings", "account"] },
]

function clean(message) {
  return String(message ?? "").trim().toLowerCase().replace(/[?!.,]+/g, " ").replace(/\s+/g, " ").trim()
}

function has(text, ...phrases) {
  return phrases.some((phrase) => text.includes(phrase))
}

function money(amount, currency) {
  return formatMoney(amount, currency || "USD")
}

function list(items, limit = 6) {
  const shown = items.slice(0, limit)
  const extra = items.length - shown.length
  return shown.join("\n") + (extra > 0 ? `\nAnd ${formatNumber(extra)} more.` : "")
}

function productLine(product) {
  const gap = shortfall(product)
  const stock = `${formatNumber(product.quantity)} on hand`
  const minimum = `minimum ${formatNumber(product.minStock)}`
  const short = gap > 0 ? `, short ${formatNumber(gap)}` : ""
  return `${product.name} (${product.sku}): ${stock}, ${minimum}${short}`
}

function matchProducts(query, products) {
  const q = String(query ?? "").toLowerCase().trim()
  if (!q) return []
  return products
    .map((product) => {
      const name = product.name.toLowerCase()
      const sku = product.sku.toLowerCase()
      let score = 0
      if (sku === q || name === q) score = 100
      else if (name.includes(q) || sku.includes(q) || q.includes(name)) score = 80
      else {
        const tokens = q.split(" ").filter((token) => token.length > 2)
        const hits = tokens.filter((token) => name.includes(token) || sku.includes(token)).length
        if (tokens.length && hits === tokens.length) score = 70
        else if (hits > 0) score = 40
      }
      return { product, score }
    })
    .filter((row) => row.score >= 70)
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name))
    .map((row) => row.product)
}

function mentioned(text, products) {
  const hits = products.filter((product) => {
    const name = product.name.toLowerCase()
    const sku = product.sku.toLowerCase()
    return text.includes(sku) || text.includes(name)
  })
  if (hits.length) return hits
  const tokens = text.split(" ").filter((token) => token.length > 3)
  return matchProducts(tokens.join(" "), products)
}

function pageFrom(text) {
  const ordered = [...PAGES].sort((a, b) => b.phrases[0].length - a.phrases[0].length)
  return ordered.find((page) => page.phrases.some((phrase) => text.includes(phrase)))?.id ?? null
}

function wantsNavigation(text) {
  return has(text, "show", "open", "find", "go to", "take me", "pull up")
}

function filterAction(patch) {
  return { type: "filter", patch: { search: "", categoryId: "all", status: "all", ...patch } }
}

function go(page, patch) {
  const actions = []
  if (patch) actions.push(filterAction(patch))
  actions.push({ type: "navigate", page })
  return actions
}

function reorderCost(products) {
  return Math.round(products.reduce((sum, product) => sum + shortfall(product) * (product.unitCost ?? product.unitPrice), 0) * 100) / 100
}

function attentionReply(products, currency, label) {
  if (!products.length) {
    return { reply: `No products are ${label}.`, suggestions: ["What's the inventory worth?", "Recent movements"] }
  }
  const cost = reorderCost(products)
  const lines = products.map(productLine)
    return {
      reply: `${formatNumber(products.length)} ${products.length === 1 ? "product is" : "products are"} ${label}.\n${list(lines)}\nRestocking to each minimum costs about ${money(cost, currency)} at current unit cost.`,
      suggestions: ["Show what needs attention", "What's the inventory worth?"],
    }
}

function describeProduct(product, currency) {
  return `${product.name} (${product.sku}) is ${STATUS_LABELS[product.status] ?? product.status}. ${formatNumber(product.quantity)} on hand, minimum ${formatNumber(product.minStock)}, cost ${money(product.unitCost ?? product.unitPrice, currency)}, sell ${money(product.unitPrice, currency)}. Category ${product.categoryName}. Supplier ${product.supplier}. Book value ${money(product.inventoryValue, currency)}.`
}

function parseMovement(text) {
  const pattern = /^(?:please |record )?(add|receive|received|restock|remove|sell|sold|issue|ship)\s+(\d+)\s+(?:of |units of |unit of )?(.+?)(?: (?:because|for|reason) (.+))?$/
  const match = text.match(pattern)
  if (!match) return null
  const verb = match[1]
  const type = ["remove", "sell", "sold", "issue", "ship"].includes(verb) ? "removal" : "addition"
  const kind = ["sell", "sold"].includes(verb)
    ? "sale"
    : ["remove", "issue", "ship"].includes(verb)
      ? "adjustment_out"
      : ["receive", "received", "restock"].includes(verb)
        ? "receipt"
        : "receipt"
  return {
    type,
    kind,
    quantity: Number(match[2]),
    query: match[3].trim(),
    reason: (match[4] || (type === "addition" ? "Received with the assistant" : "Issued with the assistant")).slice(0, 160),
  }
}

function movementReply(parsed, products) {
  if (!Number.isInteger(parsed.quantity) || parsed.quantity <= 0) {
    return { reply: "Use a whole number greater than 0.", suggestions: ["What's low?"] }
  }
  const matches = matchProducts(parsed.query, products)
  if (matches.length === 0) {
    return { reply: `I couldn't find a product matching “${parsed.query}”. Use the product name or SKU.`, suggestions: ["Show inventory"] }
  }
  if (matches.length > 1) {
    return {
      reply: `More than one product matches “${parsed.query}”.\n${list(matches.map((product) => `${product.name} (${product.sku})`))}`,
      suggestions: matches.slice(0, 3).map((product) => `${parsed.type === "addition" ? "Add" : "Remove"} ${parsed.quantity} ${product.sku}`),
    }
  }
  const product = matches[0]
  if (parsed.type === "removal" && parsed.quantity > product.quantity) {
    const reply = product.quantity === 0
      ? `${product.name} is already out of stock.`
      : `Only ${formatNumber(product.quantity)} ${product.name} on hand. Ask for ${formatNumber(product.quantity)} or less.`
    return { reply, suggestions: [`Show ${product.sku}`] }
  }
  const next = parsed.type === "addition" ? product.quantity + parsed.quantity : product.quantity - parsed.quantity
  const verb = parsed.kind || (parsed.type === "addition" ? "receipt" : "sale")
  return {
    reply: `Record a ${verb.replaceAll("_", " ")} of ${formatNumber(parsed.quantity)} for ${product.name}? ${formatNumber(product.quantity)} on hand becomes ${formatNumber(next)}. Reason: ${parsed.reason}.`,
    suggestions: ["Confirm", "Cancel"],
    pending: {
      productId: product.id,
      productName: product.name,
      type: parsed.type,
      kind: parsed.kind || (parsed.type === "addition" ? "receipt" : "sale"),
      quantity: parsed.quantity,
      date: todayInputValue(),
      reason: parsed.reason,
      next,
    },
  }
}

export function openingBrief(snapshot) {
  const products = snapshot?.products ?? []
  const currency = snapshot?.settings?.currency
  const name = snapshot?.settings?.businessName || "This workspace"
  if (!products.length) {
    return {
      reply: `${name} has no products yet. Add a category and a product, or ask me how stock movements work.`,
      suggestions: ["How do I add a product?", "What can you do?"],
    }
  }
  const stats = buildStats(products)
  const alerts = buildAlerts(products)
  const attention = alerts.length
    ? `${formatNumber(alerts.length)} ${alerts.length === 1 ? "product needs" : "products need"} attention.`
    : "Nothing is at or below its minimum."
  return {
    reply: `${name} has ${money(stats.totalValue, currency)} of inventory across ${formatNumber(stats.totalProducts)} products and ${formatNumber(stats.totalUnits)} units. ${attention}`,
    suggestions: alerts.length ? ["What should I reorder?", "Show low stock"] : ["What's most valuable?", "Recent movements"],
  }
}

export function askAssistant(message, snapshot, memory = {}) {
  const text = clean(message)
  const products = snapshot?.products ?? []
  const categories = snapshot?.categories ?? []
  const movements = snapshot?.movements ?? []
  const currency = snapshot?.settings?.currency
  const stats = buildStats(products)
  const base = { actions: [], pending: null, suggestions: [] }

  if (!text) {
    return { ...base, reply: "Ask about stock, value, suppliers, or a product." }
  }

  if (memory.pending && has(text, "cancel", "never mind", "nevermind", "stop", "no")) {
    return { ...base, reply: "Cancelled. Nothing was recorded.", suggestions: ["What's low?", "Recent movements"] }
  }

  if (memory.pending && /^(yes|confirm|do it|record it|go ahead|ok|okay)$/.test(text)) {
    return { ...base, confirmPending: true, pending: memory.pending, reply: "" }
  }

  const movement = parseMovement(text)
  if (movement) {
    return { ...base, ...movementReply(movement, products) }
  }

  if (wantsNavigation(text)) {
    const page = pageFrom(text)
    if (page && !has(text, "low", "out of stock", "reorder")) {
      const labels = { dashboard: "Dashboard", inventory: "Inventory", reorder: "Reorder", categories: "Categories", movements: "Stock Movements", reports: "Reports", settings: "Settings" }
      return { ...base, reply: `Opening ${labels[page]}.`, actions: go(page), suggestions: ["What's the inventory worth?"] }
    }
  }

  if (!products.length && !has(text, "help", "what can you", "how do i", "how to")) {
    return {
      ...base,
      reply: "The catalog is empty, so there is nothing to total yet. Add a product from Inventory after you have a category.",
      suggestions: ["How do I add a product?", "Open categories"],
      actions: has(text, "categor") ? go("categories") : [],
    }
  }

  if (has(text, "open reorder", "go to reorder", "reorder blotter")) {
    return { ...base, reply: "Opening Reorder.", actions: go("reorder"), suggestions: ["What's low?"] }
  }

  if (has(text, "out of stock", "stockout", "none left")) {
    const rows = products.filter((product) => product.status === "out")
    const answer = attentionReply(rows, currency, "out of stock")
    return { ...base, ...answer, actions: wantsNavigation(text) ? go("inventory", { status: "out" }) : [] }
  }

  if (has(text, "low stock", "running low", "reorder", "below minimum", "need stock", "what should i", "what's low", "whats low", "needs attention")) {
    const onlyLow = has(text, "low stock") && !has(text, "reorder", "below minimum", "attention")
    const rows = buildAlerts(products).filter((product) => (onlyLow ? product.status === "low" : true))
    const answer = attentionReply(rows, currency, onlyLow ? "low on stock" : "at or below minimum")
    const status = onlyLow ? "low" : "attention"
    return { ...base, ...answer, actions: wantsNavigation(text) ? go("inventory", { status }) : [] }
  }

  if (has(text, "worth", "inventory value", "total value", "how much inventory")) {
    return {
      ...base,
      reply: `Book value is ${money(stats.totalValue, currency)} at cost. Mark (sell) is ${money(stats.retailValue ?? stats.totalValue, currency)}, from ${formatNumber(stats.totalUnits)} units across ${formatNumber(stats.totalProducts)} products.`,
      suggestions: ["What's most valuable?", "Open reports"],
      actions: wantsNavigation(text) ? go("reports") : [],
    }
  }

  if (has(text, "how many products", "how many items", "product count", "number of products")) {
    return { ...base, reply: `There are ${formatNumber(stats.totalProducts)} products.`, suggestions: ["How many units?", "Open inventory"] }
  }

  if (has(text, "how many units", "units on hand", "total units")) {
    return { ...base, reply: `${formatNumber(stats.totalUnits)} units are on hand.`, suggestions: ["What's the inventory worth?"] }
  }

  if (has(text, "most valuable", "top product", "highest value", "biggest value")) {
    const top = [...products].sort((a, b) => b.inventoryValue - a.inventoryValue).slice(0, 5)
    return {
      ...base,
      reply: top.length ? `Highest inventory value:\n${list(top.map((product) => `${product.name}: ${money(product.inventoryValue, currency)}`))}` : "No products yet.",
      suggestions: top[0] ? [`Show ${top[0].sku}`] : [],
    }
  }

  if (has(text, "supplier")) {
    const named = mentioned(text, products)
    if (named.length === 1) {
      return { ...base, reply: `${named[0].name} is supplied by ${named[0].supplier}.`, suggestions: [`Show ${named[0].sku}`] }
    }
    const groups = new Map()
    for (const product of products) {
      const current = groups.get(product.supplier) || { units: 0, value: 0, count: 0 }
      current.units += product.quantity
      current.value += product.inventoryValue
      current.count += 1
      groups.set(product.supplier, current)
    }
    const lines = [...groups.entries()]
      .sort((a, b) => b[1].value - a[1].value)
      .map(([supplier, row]) => `${supplier}: ${formatNumber(row.count)} products, ${formatNumber(row.units)} units, ${money(row.value, currency)}`)
    return { ...base, reply: lines.length ? `Suppliers:\n${list(lines)}` : "No suppliers yet.", suggestions: ["What's most valuable?"] }
  }

  if (has(text, "categor")) {
    const summaries = buildCategorySummaries(categories, products)
    if (!summaries.length) {
      return { ...base, reply: "No categories yet. Create one before adding products.", actions: go("categories"), suggestions: ["Open categories"] }
    }
    const lines = summaries.map((category) => `${category.name}: ${formatNumber(category.productCount)} products, ${money(category.value, currency)} (${category.share.toFixed(1)}%)`)
    return {
      ...base,
      reply: `Categories:\n${list(lines)}`,
      suggestions: ["Open reports"],
      actions: wantsNavigation(text) ? go("reports") : [],
    }
  }

  if (has(text, "recent", "latest", "last movement", "what moved", "movements")) {
    const named = mentioned(text, products)
    const rows = named.length === 1 ? movements.filter((movement) => movement.productId === named[0].id) : movements
    const latest = rows.slice(0, 6)
    if (!latest.length) {
      return { ...base, reply: named.length === 1 ? `No movements for ${named[0].name} yet.` : "No movements yet.", suggestions: ["How do I record a movement?"] }
    }
    const lines = latest.map((movement) => {
      const sign = movement.type === "addition" ? "+" : "−"
      return `${formatDate(movement.date)} ${sign}${formatNumber(movement.quantity)} ${movement.productName}: ${movement.reason}`
    })
    return {
      ...base,
      reply: `${named.length === 1 ? named[0].name : "Latest movements"}:\n${lines.join("\n")}`,
      suggestions: ["Open movements"],
      actions: wantsNavigation(text) ? go("movements") : [],
    }
  }

  const matches = mentioned(text, products)
  if (matches.length === 1) {
    return {
      ...base,
      reply: describeProduct(matches[0], currency),
      suggestions: [`Show ${matches[0].sku}`, "Recent movements"],
      actions: wantsNavigation(text) ? go("inventory", { search: matches[0].sku }) : [],
    }
  }
  if (matches.length > 1) {
    return {
      ...base,
      reply: `I found ${formatNumber(matches.length)} products.\n${list(matches.map((product) => `${product.name} (${product.sku})`))}`,
      suggestions: matches.slice(0, 3).map((product) => `Show ${product.sku}`),
      actions: wantsNavigation(text) ? go("inventory", { search: text.split(" ").filter((token) => token.length > 3).slice(-1)[0] || "" }) : [],
    }
  }

  if (has(text, "what can you", "help", "how do i add", "how to add", "how do i record", "how to record")) {
    return {
      ...base,
      reply: "I use the stock already in this account. Ask what is low, what the inventory is worth, who supplies a product, or what moved recently. You can also say “Add 5 ELEC-1005 because a delivery arrived” and I will ask you to confirm before anything is saved.",
      suggestions: ["What's low?", "What's the inventory worth?", "Recent movements"],
    }
  }

  return {
    ...base,
    reply: "I can answer from this account's stock, value, suppliers, categories, and movements. Try “what's low?” or name a product.",
    suggestions: ["What's low?", "What's the inventory worth?", "What can you do?"],
  }
}
