import { useState } from "react"
import { getStockStatus, parseWholeNumber } from "../utils/inventory.js"
import Field from "./Field.jsx"
import Modal from "./Modal.jsx"
import StatusBadge from "./StatusBadge.jsx"

function toDraft(product, categories) {
  if (!product) {
    return {
      name: "",
      sku: "",
      categoryId: categories.length === 1 ? categories[0].id : "",
      quantity: "",
      unitCost: "",
      unitPrice: "",
      supplier: "",
      location: "",
      minStock: "",
      description: "",
    }
  }
  return {
    name: product.name,
    sku: product.sku,
    categoryId: product.categoryId,
    quantity: String(product.quantity),
    unitCost: Number(product.unitCost ?? product.unitPrice).toFixed(2),
    unitPrice: Number(product.unitPrice).toFixed(2),
    supplier: product.supplier,
    location: product.location ?? "",
    minStock: String(product.minStock),
    description: product.description ?? "",
  }
}

export default function ProductForm({ product, categories, onSubmit, onClose }) {
  const [draft, setDraft] = useState(() => toDraft(product, categories))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const quantity = parseWholeNumber(draft.quantity)
  const minStock = parseWholeNumber(draft.minStock)
  const preview = quantity !== null && minStock !== null ? getStockStatus({ quantity, minStock }) : null

  function change(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await onSubmit(draft)
      if (!result?.ok) setErrors(result?.errors || { form: "Could not save the product." })
    } catch {
      setErrors({ form: "Could not save the product. Check your connection and try again." })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={product ? "Edit product" : "Add product"} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {errors.form ? <p className="form-error">{errors.form}</p> : null}
        <div className="form-grid">
          <Field id="product-name" label="Product name" error={errors.name}>
            <input id="product-name" value={draft.name} maxLength={80} autoFocus autoComplete="off" onChange={(event) => change("name", event.target.value)} />
          </Field>
          <Field id="product-sku" label="SKU" error={errors.sku}>
            <input id="product-sku" value={draft.sku} maxLength={40} autoComplete="off" placeholder="ELEC-1008" onChange={(event) => change("sku", event.target.value)} />
          </Field>
          <Field id="product-category" label="Category" error={errors.categoryId}>
            <select id="product-category" value={draft.categoryId} onChange={(event) => change("categoryId", event.target.value)}>
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </Field>
          <Field id="product-supplier" label="Supplier" error={errors.supplier}>
            <input id="product-supplier" value={draft.supplier} maxLength={80} autoComplete="off" onChange={(event) => change("supplier", event.target.value)} />
          </Field>
          <Field id="product-location" label="Location" error={errors.location} hint="Warehouse, shelf, or bin.">
            <input id="product-location" value={draft.location} maxLength={80} autoComplete="off" placeholder="Aisle B / Bin 12" onChange={(event) => change("location", event.target.value)} />
          </Field>
          <Field
            id="product-quantity"
            label={product ? "Quantity" : "Opening quantity"}
            error={errors.quantity}
            hint={product ? "Change the count from Stock Movements. Saving this form leaves the quantity as it is." : "Saved as an opening stock movement."}
          >
            <input
              id="product-quantity"
              inputMode="numeric"
              value={draft.quantity}
              readOnly={Boolean(product)}
              autoComplete="off"
              onChange={(event) => change("quantity", event.target.value)}
            />
          </Field>
          <Field id="product-cost" label="Unit cost" error={errors.unitCost} hint="What you pay. Book value uses this.">
            <input id="product-cost" inputMode="decimal" value={draft.unitCost} placeholder="0.00" autoComplete="off" onChange={(event) => change("unitCost", event.target.value)} />
          </Field>
          <Field id="product-price" label="Selling price" error={errors.unitPrice} hint="What you charge. Mark uses this.">
            <input id="product-price" inputMode="decimal" value={draft.unitPrice} placeholder="0.00" autoComplete="off" onChange={(event) => change("unitPrice", event.target.value)} />
          </Field>
          <Field id="product-min" label="Minimum stock" error={errors.minStock} hint="Alerts appear when quantity is above zero and at or below this number.">
            <input id="product-min" inputMode="numeric" value={draft.minStock} autoComplete="off" onChange={(event) => change("minStock", event.target.value)} />
          </Field>
          <div className="field">
            <span className="label-like">Stock status</span>
            {preview ? <StatusBadge status={preview} /> : <p className="field-hint">Enter quantity and minimum stock to preview status.</p>}
          </div>
          <Field id="product-description" className="span-2" label="Description (optional)" error={errors.description}>
            <textarea id="product-description" rows={3} maxLength={280} value={draft.description} onChange={(event) => change("description", event.target.value)} />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save product"}</button>
        </div>
      </form>
    </Modal>
  )
}
