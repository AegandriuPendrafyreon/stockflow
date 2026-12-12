import { useState } from "react"
import { Eye, EyeOff, Package } from "lucide-react"
import Field from "../components/Field.jsx"
import { useAuth } from "../hooks/useAuth.jsx"

export default function ResetPassword() {
  const { updatePassword } = useAuth()
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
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
          {errors.form ? <p className="form-error" role="alert">{errors.form}</p> : null}
          <Field id="new-password" label="New password" error={errors.password}>
            <div className="password-field">
              <input id="new-password" type={showPassword ? "text" : "password"} value={password} autoComplete="new-password" autoFocus onChange={(event) => setPassword(event.target.value)} />
              <button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>
          <Field id="confirm-password" label="Confirm password" error={errors.confirm}>
            <div className="password-field">
              <input id="confirm-password" type={showConfirm ? "text" : "password"} value={confirm} autoComplete="new-password" onChange={(event) => setConfirm(event.target.value)} />
              <button type="button" className="password-toggle" aria-label={showConfirm ? "Hide password" : "Show password"} onClick={() => setShowConfirm((value) => !value)}>
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>
          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy ? "Saving..." : "Save password"}
          </button>
        </form>
      </section>
    </div>
  )
}
