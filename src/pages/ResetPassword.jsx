import { useState } from "react"
import { Package } from "lucide-react"
import Field from "../components/Field.jsx"
import { useAuth } from "../hooks/useAuth.jsx"

export default function ResetPassword() {
  const { updatePassword } = useAuth()
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const next = {}
    if (password.length < 8) next.password = "Use at least 8 characters."
    if (password !== confirm) next.confirm = "Those passwords do not match."
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)
    if (!result.ok) setErrors({ form: result.error })
  }

  return (
    <div className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true"><Package size={18} /></span>
          <strong>StockFlow</strong>
        </div>
        <h1>Choose a new password</h1>
        <p className="auth-copy">Use at least 8 characters. You will stay signed in after it is saved.</p>
        <form onSubmit={submit} noValidate className="auth-form">
          {errors.form ? <p className="form-error">{errors.form}</p> : null}
          <Field id="new-password" label="New password" error={errors.password}>
            <input id="new-password" type="password" value={password} autoComplete="new-password" autoFocus onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field id="confirm-password" label="Confirm password" error={errors.confirm}>
            <input id="confirm-password" type="password" value={confirm} autoComplete="new-password" onChange={(event) => setConfirm(event.target.value)} />
          </Field>
          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy ? "Saving..." : "Save password"}
          </button>
        </form>
      </section>
    </div>
  )
}
