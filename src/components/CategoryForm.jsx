import { useState } from "react"
import Field from "./Field.jsx"
import Modal from "./Modal.jsx"

export default function CategoryForm({ category, onSubmit, onClose }) {
  const [draft, setDraft] = useState({
    name: category?.name ?? "",
    description: category?.description ?? "",
  })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  function change(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const result = await onSubmit(draft)
      if (!result?.ok) setErrors(result?.errors || { form: "Could not save the category." })
    } catch {
      setErrors({ form: "Could not save the category. Check your connection and try again." })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={category ? "Edit category" : "Add category"} onClose={onClose} size="sm">
      <form onSubmit={handleSubmit} noValidate>
        {errors.form ? <p className="form-error">{errors.form}</p> : null}
        <div className="form-grid single">
          <Field id="category-name" label="Category name" error={errors.name}>
            <input id="category-name" value={draft.name} maxLength={40} autoFocus autoComplete="off" onChange={(event) => change("name", event.target.value)} />
          </Field>
          <Field id="category-description" label="Description" error={errors.description}>
            <textarea id="category-description" rows={3} maxLength={160} value={draft.description} onChange={(event) => change("description", event.target.value)} />
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save category"}</button>
        </div>
      </form>
    </Modal>
  )
}
