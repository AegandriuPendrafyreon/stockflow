import { useState } from "react"
import { Download, Plus, Search } from "lucide-react"
import EmptyState from "../components/EmptyState.jsx"
import MovementForm from "../components/MovementForm.jsx"
import Notice from "../components/Notice.jsx"
import { useInventory } from "../hooks/useInventory.jsx"
import { downloadCsv } from "../utils/csv.js"
import { formatDate, formatNumber } from "../utils/format.js"
import { describeMovementProduct } from "../utils/inventory.js"
import { MOVEMENT_KINDS, inferMovementKind, movementKindLabel } from "../utils/movements.js"

export default function StockMovements({ onNavigate }) {
  const { products, movements, recordMovement, canWriteMovements } = useInventory()
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState("")
  const [search, setSearch] = useState("")
  const [kind, setKind] = useState("all")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")

  const visible = movements.filter((movement) => {
    const described = describeMovementProduct(movement, products)
    const haystack = `${described.name} ${described.sku} ${movement.reason} ${movementKindLabel(movement)}`.toLowerCase()
    const matchesSearch = haystack.includes(search.trim().toLowerCase())
    const movementKindId = inferMovementKind(movement)
    const matchesKind = kind === "all"
      || kind === movementKindId
      || (kind === "addition" && movement.type === "addition")
      || (kind === "removal" && movement.type === "removal")
    const matchesFrom = !from || movement.date >= from
    const matchesTo = !to || movement.date <= to
    return matchesSearch && matchesKind && matchesFrom && matchesTo
  })

  function exportMovements() {
    downloadCsv("stockflow-movements.csv", [
      ["date", "product", "sku", "kind", "direction", "quantity", "reason"],
      ...visible.map((movement) => {
        const described = describeMovementProduct(movement, products)
        return [
          movement.date,
          described.name,
          described.sku,
          inferMovementKind(movement),
          movement.type,
          movement.quantity,
          movement.reason,
        ]
      }),
    ])
  }

  async function saveMovement(draft) {
    const result = await recordMovement(draft)
    if (!result.ok) return result
    setNotice(`Recorded ${movementKindLabel(result)} of ${formatNumber(result.quantity)} for ${result.productName}. New quantity: ${formatNumber(result.nextQuantity)}.`)
    setOpen(false)
    return result
  }

  return (
    <div className="page">
      <Notice onDismiss={() => setNotice("")}>{notice}</Notice>
      <section className="panel">
        <div className="toolbar">
          <div className="search-field">
            <Search size={16} aria-hidden="true" />
            <label className="sr-only" htmlFor="movement-search">Search movements</label>
            <input id="movement-search" value={search} placeholder="Search product, SKU, or reason" onChange={(event) => setSearch(event.target.value)} />
          </div>
          <label className="filter">
            <span className="sr-only">From date</span>
            <input type="date" value={from} aria-label="From date" onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="filter">
            <span className="sr-only">To date</span>
            <input type="date" value={to} aria-label="To date" onChange={(event) => setTo(event.target.value)} />
          </label>
          <label className="filter">
            <span className="sr-only">Movement type</span>
            <select value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="all">All movements</option>
              {MOVEMENT_KINDS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
              <option value="addition">All additions</option>
              <option value="removal">All removals</option>
            </select>
          </label>
          <button type="button" className="btn btn-secondary" onClick={exportMovements} disabled={visible.length === 0}>
            <Download size={16} /> Export CSV
          </button>
          {canWriteMovements ? (
            <button
              type="button"
              className="btn btn-primary toolbar-end"
              onClick={() => {
                if (products.length === 0) {
                  setNotice("Add a product before recording a movement.")
                  return
                }
                setOpen(true)
              }}
            >
              <Plus size={16} /> Record movement
            </button>
          ) : null}
        </div>
        <p className="result-count">Showing {formatNumber(visible.length)} of {formatNumber(movements.length)} movements</p>
        {visible.length === 0 ? (
          <EmptyState
            title={movements.length === 0 ? "No movements yet" : "No matching movements"}
            message={
              products.length === 0
                ? "Add a product, then record stock coming in or going out."
                : (canWriteMovements ? "Record a receipt or a sale, or clear the search." : "No movements match these filters.")
            }
            action={products.length === 0 ? <button type="button" className="btn btn-primary" onClick={() => onNavigate("inventory")}>Go to inventory</button> : null}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table stack">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Type</th>
                  <th>Quantity</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((movement) => {
                  const described = describeMovementProduct(movement, products)
                  return (
                    <tr key={movement.id}>
                      <td data-label="Date"><time dateTime={movement.date}>{formatDate(movement.date)}</time></td>
                      <td data-label="Product">
                        <div className="product-cell">
                          <strong>{described.name}{described.deleted ? " (deleted)" : ""}</strong>
                          <span>{described.sku}</span>
                        </div>
                      </td>
                      <td data-label="Type">
                        <span className={movement.type === "addition" ? "badge badge-in" : "badge badge-out"}>
                          {movementKindLabel(movement)}
                        </span>
                      </td>
                      <td data-label="Quantity" className={movement.type === "addition" ? "qty-up" : "qty-down"}>
                        {movement.type === "addition" ? "+" : "−"}{formatNumber(movement.quantity)}
                      </td>
                      <td data-label="Reason">{movement.reason}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {open ? <MovementForm products={products} onSubmit={saveMovement} onClose={() => setOpen(false)} /> : null}
    </div>
  )
}
