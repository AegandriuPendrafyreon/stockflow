import { useState } from "react"
import { ScanLine } from "lucide-react"
import { todayInputValue } from "../utils/format.js"
import { getNextQuantity, parseWholeNumber } from "../utils/inventory.js"
import { MOVEMENT_KINDS, defaultReasonForKind, movementKind } from "../utils/movements.js"
import BarcodeScanner from "./BarcodeScanner.jsx"
import Field from "./Field.jsx"
import Modal from "./Modal.jsx"

export default function MovementForm({
  products,
  onSubmit,
  onClose,
  initialProductId = "",
  initialKind = "receipt",
  initialQuantity = "",
  initialReason = "",
}) {
  const [draft, setDraft] = useState({
    productId: initialProductId,
    kind: initialKind,
    quantity: initialQuantity,
    date: todayInputValue(),
    reason: initialReason || defaultReasonForKind(initialKind),
  })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [scanning, setScanning] = useState(false)
  const product = products.find((item) => item.id === draft.productId)
  const kind = movementKind(draft.kind)
  const quantity = parseWholeNumber(draft.quantity)
  const nextQuantity = getNextQuantity(product, kind?.type, quantity)
  let preview = "Choose a product and quantity to preview the new count."
  if (product && quantity !== null && quantity > 0 && kind) {
    if (kind.type === "removal" && quantity > product.quantity) {
      preview = product.quantity === 0 ? "This product is already out of stock." : `Only ${product.quantity} on hand.`
    } else if (nextQuantity !== null) {
      preview = `${product.quantity} on hand will become ${nextQuantity}.`
    }
  }

  function change(field, value) {
    setDraft((current) => {
      const next = { ...current, [field]: value }
      if (field === "kind" && (!current.reason || current.reason === defaultReasonForKind(current.kind))) {
        next.reason = defaultReasonForKind(value)
      }
      return next
    })
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }))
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
          {errors.form ? <p className="form-error">{errors.form}</p> : null}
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
            <Field id="movement-kind" className="span-2" label="Movement type" error={errors.kind} hint={kind?.hint}>
              <select id="movement-kind" value={draft.kind} onChange={(event) => change("kind", event.target.value)}>
                {MOVEMENT_KINDS.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </Field>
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
