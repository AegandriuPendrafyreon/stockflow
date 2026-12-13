import { useMemo, useState } from "react"
import { ScanLine } from "lucide-react"
import BarcodeScanner from "../components/BarcodeScanner.jsx"
import EmptyState from "../components/EmptyState.jsx"
import Notice from "../components/Notice.jsx"
import StatusBadge from "../components/StatusBadge.jsx"
import { useInventory } from "../hooks/useInventory.jsx"
import { suggestedReceiveQty } from "../utils/bookSeries.js"
import { formatMoney, formatNumber, todayInputValue } from "../utils/format.js"
import { shortfall } from "../utils/inventory.js"

export default function Reorder({ onNavigate }) {
  const { alerts, recordMovement, settings } = useInventory()
  const [qtys, setQtys] = useState({})
  const [busyId, setBusyId] = useState("")
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const [scanning, setScanning] = useState(false)
  const currency = settings.currency

  const rows = useMemo(
    () => alerts.map((product) => {
      const suggested = suggestedReceiveQty(product)
      const quantity = parseInt(qtys[product.id] ?? String(suggested), 10)
      const validQty = Number.isFinite(quantity) && quantity > 0 ? quantity : suggested
      return { product, suggested, quantity: validQty, cost: validQty * (product.unitCost ?? product.unitPrice) }
    }),
    [alerts, qtys],
  )

  const totalCost = rows.reduce((sum, row) => sum + row.cost, 0)

  async function receive(row) {
    setBusyId(row.product.id)
    setError("")
    const result = await recordMovement({
      productId: row.product.id,
      type: "addition",
      quantity: String(row.quantity),
      date: todayInputValue(),
      reason: `Purchase received from ${row.product.supplier}`,
    })
    setBusyId("")
    if (!result.ok) {
      setError(result.errors?.quantity || result.errors?.form || "Could not record the receipt.")
      return
    }
    setNotice(`Received ${formatNumber(result.quantity)} of ${result.productName}. On hand: ${formatNumber(result.nextQuantity)}.`)
  }

  function applyScan(code) {
    setScanning(false)
    const match = alerts.find((product) => product.sku.toLowerCase() === code.toLowerCase())
    if (!match) {
      setError(`No low-stock SKU matches ${code}.`)
      return
    }
    const row = rows.find((item) => item.product.id === match.id)
    if (row) receive(row)
  }

  return (
    <div className="page">
      <Notice onDismiss={() => setNotice("")}>{notice}</Notice>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="panel-kicker"><span>Desk</span><strong>Restock</strong></p>
            <h2>Reorder blotter</h2>
            <p>Suggested quantity fills to the minimum. Receive writes a purchase onto the ledger.</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => setScanning(true)} disabled={alerts.length === 0}>
            <ScanLine size={16} /> Scan SKU
          </button>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title="Nothing to reorder"
            message="Every product is above its minimum."
            action={<button type="button" className="btn btn-primary" onClick={() => onNavigate("inventory")}>Open inventory</button>}
          />
        ) : (
          <>
            <p className="result-count">
              {formatNumber(rows.length)} names · restock cost {formatMoney(totalCost, currency)}
            </p>
            <div className="table-wrap">
              <table className="data-table stack">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Supplier</th>
                    <th>On hand</th>
                    <th>Needed</th>
                    <th>Receive</th>
                    <th>Cost</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.product.id}>
                      <td data-label="Product">
                        <div className="product-cell">
                          <strong>{row.product.name}</strong>
                          <span>{row.product.sku}</span>
                        </div>
                      </td>
                      <td data-label="Supplier">{row.product.supplier}</td>
                      <td data-label="On hand">{formatNumber(row.product.quantity)}</td>
                      <td data-label="Needed">{formatNumber(shortfall(row.product) || row.suggested)}</td>
                      <td data-label="Receive">
                        <label className="sr-only" htmlFor={`qty-${row.product.id}`}>Quantity for {row.product.name}</label>
                        <input
                          id={`qty-${row.product.id}`}
                          className="qty-input"
                          inputMode="numeric"
                          value={qtys[row.product.id] ?? String(row.suggested)}
                          onChange={(event) => setQtys((current) => ({ ...current, [row.product.id]: event.target.value }))}
                        />
                      </td>
                      <td data-label="Cost">{formatMoney(row.cost, currency)}</td>
                      <td data-label="Status"><StatusBadge status={row.product.status} /></td>
                      <td data-label="Action">
                        <button type="button" className="btn btn-primary" disabled={busyId === row.product.id} onClick={() => receive(row)}>
                          {busyId === row.product.id ? "Saving..." : "Receive"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      {scanning ? (
        <BarcodeScanner
          title="Scan a low-stock SKU"
          onDetect={applyScan}
          onClose={() => setScanning(false)}
        />
      ) : null}
    </div>
  )
}
