export const PRODUCT_COLUMNS = ["name", "sku", "category", "quantity", "unit_cost", "unit_price", "supplier", "min_stock", "location", "description"]
const REQUIRED_PRODUCT_COLUMNS = ["name", "sku", "category", "quantity", "unit_price", "supplier", "min_stock"]

function escapeCell(value) {
  const text = String(value ?? "")
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`
  return text
}

export function toCsv(rows) {
  return rows.map((row) => row.map(escapeCell).join(",")).join("\r\n")
}

export function parseCsv(text) {
  const input = String(text ?? "").replace(/^\uFEFF/, "")
  const rows = []
  let row = []
  let cell = ""
  let quoted = false

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          cell += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        cell += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
      continue
    }
    if (char === ",") {
      row.push(cell)
      cell = ""
      continue
    }
    if (char === "\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
      continue
    }
    if (char !== "\r") cell += char
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }

  return rows.filter((line) => line.some((item) => String(item).trim() !== ""))
}

export function parseProductCsv(text) {
  const table = parseCsv(text)
  if (table.length === 0) return { rows: [], error: "The file is empty." }
  const headers = table[0].map((header) => header.trim().toLowerCase())
  const missing = REQUIRED_PRODUCT_COLUMNS.filter((column) => !headers.includes(column))
  if (missing.length) return { rows: [], error: `Missing columns: ${missing.join(", ")}.` }
  const index = Object.fromEntries(headers.map((header, position) => [header, position]))
  const rows = table.slice(1).map((line, offset) => {
    const unitPrice = line[index.unit_price] ?? ""
    const unitCost = index.unit_cost === undefined ? unitPrice : (line[index.unit_cost] ?? unitPrice)
    return {
      line: offset + 2,
      name: line[index.name] ?? "",
      sku: line[index.sku] ?? "",
      category: line[index.category] ?? "",
      quantity: line[index.quantity] ?? "",
      unitCost,
      unitPrice,
      supplier: line[index.supplier] ?? "",
      minStock: line[index.min_stock] ?? "",
      location: index.location === undefined ? "" : (line[index.location] ?? ""),
      description: index.description === undefined ? "" : (line[index.description] ?? ""),
    }
  })
  if (rows.length === 0) return { rows: [], error: "Add at least one product under the header row." }
  return { rows, error: "" }
}

export function downloadCsv(filename, rows) {
  const blob = new Blob([`\uFEFF${toCsv(rows)}`], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
