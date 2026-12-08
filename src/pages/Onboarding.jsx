import { useState } from "react"
import { Package } from "lucide-react"
import Field from "../components/Field.jsx"
import { useInventory } from "../hooks/useInventory.jsx"
import { CURRENCIES } from "../utils/inventory.js"

export default function Onboarding() {
  const { settings, categories, updateSettings, addCategory } = useInventory()
  const [businessName, setBusinessName] = useState(settings.businessName === "My business" ? "" : settings.businessName)
  const [currency, setCurrency] = useState(settings.currency || "USD")
  const [categoryName, setCategoryName] = useState("")
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    const saved = await updateSettings({ businessName, currency })
    if (!saved.ok) {
      setBusy(false)
      setErrors(saved.errors || { form: "Could not save your workspace." })
      return
    }
    const trimmedCategory = categoryName.trim()
    const categoryExists = categories.some((category) => category.name.toLowerCase() === trimmedCategory.toLowerCase())
    if (trimmedCategory && !categoryExists) {
      const added = await addCategory({ name: trimmedCategory, description: "" })
      if (!added.ok) {
        setBusy(false)
        setErrors({ categoryName: added.errors?.name || added.errors?.form || added.error || "Could not add that category." })
        return
      }
    }
    const done = await updateSettings({ businessName, currency, setupComplete: true })
    setBusy(false)
    if (!done.ok) setErrors(done.errors || { form: "Could not finish setup." })
  }

  return (
    <div className="auth-screen">
      <section className="auth-card setup-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true"><Package size={18} /></span>
          <strong>StockFlow</strong>
        </div>
        <h1>Set up your workspace</h1>
        <p className="auth-copy">This account starts empty. Add the business name, currency, and an optional first category.</p>
        <form onSubmit={submit} noValidate className="auth-form">
          {errors.form ? <p className="form-error">{errors.form}</p> : null}
          <Field id="setup-business" label="Business name" error={errors.businessName}>
            <input id="setup-business" value={businessName} maxLength={60} autoFocus autoComplete="organization" onChange={(event) => setBusinessName(event.target.value)} />
          </Field>
          <Field id="setup-currency" label="Currency" error={errors.currency} hint="This labels prices. It does not convert them.">
            <select id="setup-currency" value={currency} onChange={(event) => setCurrency(event.target.value)}>
              {CURRENCIES.map((item) => (
                <option key={item.code} value={item.code}>{item.label}</option>
              ))}
            </select>
          </Field>
          <Field id="setup-category" label="First category (optional)" error={errors.categoryName}>
            <input id="setup-category" value={categoryName} maxLength={40} autoComplete="off" onChange={(event) => setCategoryName(event.target.value)} />
          </Field>
          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy ? "Saving..." : "Continue"}
          </button>
        </form>
      </section>
    </div>
  )
}
