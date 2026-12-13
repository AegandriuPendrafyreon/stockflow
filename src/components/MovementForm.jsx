import { useState } from "react"
import { ScanLine } from "lucide-react"
import { todayInputValue } from "../utils/format.js"
import { getNextQuantity, parseWholeNumber } from "../utils/inventory.js"
import BarcodeScanner from "./BarcodeScanner.jsx"
import Field from "./Field.jsx"
import Modal from "./Modal.jsx"

export default function MovementForm({ products, onSubmit, onClose, initialProductId = "", initialType = "addition", initialQuantity = "", initialReason = "" }) {
  const [draft, setDraft] = useState({
    productId: initialProductId,
    type: initialType,
    quantity: initialQuantity,
    date: todayInputValue(),
    reason: initialReason,
  })
  const [scanning, setScanning] = useState(false)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const product = products.find((item) => item.id === draft.productId)
  const quantity = parseWholeNumber(draft.quantity)
  const nextQuantity = getNextQuantity(product, draft.type, quantity)
  let preview = "Choose a product and quantity to preview the new count."
  if (product && quantity !== null && quantity > 0) {
    if (draft.type === "removal" && quantity > product.quantity) {
      preview = product.quantity === 0 ? "This product is already out of stock." : `Only ${product.quantity} on hand.`
    } else if (nextQuantity !== null) {
      preview = `${product.quantity} on hand will become ${nextQuantity}.`
    }
  }

  function change(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await onSubmit(draft)
      if (!result?.ok) setErrors(result?.errors || { form: "Could not record the movement." })
    } catch {
      setErrors({ form: "Could not record the movement. Check your connection and try again." })
    } finally {
      setSaving(false)
    }
  }

  const ordered = [...products].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <>
    <Modal title="Record movement" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <p className="form-intro">Saving updates the product quantity immediately.</p>
        <div className="form-grid">
          <Field id="movement-product" label="Product" error={errors.productId}>
            <div className="scan-field">
              <select id="movement-product" value={draft.productId} autoFocus onChange={(event) => change("productId", event.target.value)}>
                <option value="">Choose a product</option>
                {ordered.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.sku} ({item.quantity} on hand)
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-secondary scan-button" onClick={() => setScanning(true)}>
                <ScanLine size={16} /> Scan
              </button>
            </div>
          </Field>
          <Field id="movement-date" label="Date" error={errors.date}>
            <input id="movement-date" type="date" value={draft.date} onChange={(event) => change("date", event.target.value)} />
          </Field>
          <div className="field span-2">
            <span className="label-like" id="movement-type-label">Movement type</span>
            <div className="segmented" role="radiogroup" aria-labelledby="movement-type-label">
              <button type="button" role="radio" aria-checked={draft.type === "addition"} className={draft.type === "addition" ? "active addition" : ""} onClick={() => change("type", "addition")}>
                Stock addition
              </button>
              <button type="button" role="radio" aria-checked={draft.type === "removal"} className={draft.type === "removal" ? "active removal" : ""} onClick={() => change("type", "removal")}>
                Stock removal
              </button>
            </div>
            {errors.type ? <p className="field-error">{errors.type}</p> : null}
          </div>
          <Field id="movement-quantity" label="Quantity" error={errors.quantity}>
            <input id="movement-quantity" inputMode="numeric" value={draft.quantity} autoComplete="off" onChange={(event) => change("quantity", event.target.value)} />
          </Field>
          <div className="field">
            <span className="label-like">Resulting stock</span>
            <p className="preview-stock">{preview}</p>
          </div>
          <Field id="movement-reason" className="span-2" label="Reason" error={errors.reason}>
            <textarea id="movement-reason" rows={3} maxLength={160} value={draft.reason} placeholder="Purchase order received from PaperCo" onChange={(event) => change("reason", event.target.value)} />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save movement"}</button>
        </div>
      </form>
    </Modal>
    {scanning ? (
      <BarcodeScanner
        title="Scan a product SKU"
        onClose={() => setScanning(false)}
        onDetect={(code) => {
          const match = products.find((item) => item.sku.toLowerCase() === code.toLowerCase())
          setScanning(false)
          if (match) change("productId", match.id)
          else setErrors((current) => ({ ...current, productId: `No product matches ${code}.` }))
        }}
      />
    ) : null}
    </>
  )
}
