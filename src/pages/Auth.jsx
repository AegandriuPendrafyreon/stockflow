import { useState } from "react"
import { Package } from "lucide-react"
import Field from "../components/Field.jsx"
import { useAuth } from "../hooks/useAuth.jsx"

export default function Auth() {
  const { signIn, signUp, requestPasswordReset } = useAuth()
  const [mode, setMode] = useState("sign-in")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [businessName, setBusinessName] = useState("")
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)

  function validate() {
    const next = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Enter a valid email address."
    if (mode !== "forgot" && password.length < 8) next.password = "Use at least 8 characters."
    if (mode === "sign-up" && businessName.trim().length > 60) next.businessName = "Use 60 characters or fewer."
    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const next = validate()
    setErrors(next)
    setFormError("")
    setNotice("")
    if (Object.keys(next).length) return

    setBusy(true)
    const result = mode === "sign-in"
      ? await signIn(email.trim(), password)
      : mode === "forgot"
        ? await requestPasswordReset(email.trim())
        : await signUp(email.trim(), password, businessName.trim())
    setBusy(false)

    if (!result.ok) {
      setFormError(result.error)
      return
    }
    if (mode === "forgot") {
      setNotice("If that email has an account, a reset link is on its way.")
      return
    }
    if (result.needsEmailConfirmation) {
      setNotice("Check your email to confirm the account, then sign in.")
    }
  }

  const creating = mode === "sign-up"
  const forgot = mode === "forgot"

  return (
    <div className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true"><Package size={18} /></span>
          <strong>StockFlow</strong>
        </div>
        <h1>{forgot ? "Reset your password" : creating ? "Create your account" : "Sign in"}</h1>
        <p className="auth-copy">
          {forgot
            ? "We will email a link that lets you choose a new password."
            : creating
              ? "A new account starts empty. You can add your own products, or load the demo catalog later from Settings."
              : "Your products, movements, and settings are loaded from your account."}
        </p>
        {forgot ? null : (
          <div className="segmented auth-toggle" role="tablist" aria-label="Account action">
            <button type="button" className={mode === "sign-in" ? "active" : ""} onClick={() => setMode("sign-in")}>Sign in</button>
            <button type="button" className={mode === "sign-up" ? "active" : ""} onClick={() => setMode("sign-up")}>Create account</button>
          </div>
        )}
        <form onSubmit={handleSubmit} noValidate className="auth-form">
          {formError ? <p className="form-error">{formError}</p> : null}
          {notice ? <p className="auth-note">{notice}</p> : null}
          {creating ? (
            <Field id="business-name" label="Business name (optional)" error={errors.businessName}>
              <input id="business-name" value={businessName} maxLength={60} autoComplete="organization" onChange={(event) => setBusinessName(event.target.value)} />
            </Field>
          ) : null}
          <Field id="email" label="Email" error={errors.email}>
            <input id="email" type="email" value={email} autoComplete="email" autoFocus onChange={(event) => setEmail(event.target.value)} />
          </Field>
          {forgot ? null : (
            <Field id="password" label="Password" error={errors.password} hint={creating ? "At least 8 characters." : undefined}>
              <input id="password" type="password" value={password} autoComplete={creating ? "new-password" : "current-password"} onChange={(event) => setPassword(event.target.value)} />
            </Field>
          )}
          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy ? "Please wait..." : forgot ? "Send reset link" : creating ? "Create account" : "Sign in"}
          </button>
          {creating ? null : (
            <button type="button" className="text-button auth-switch" onClick={() => { setMode(forgot ? "sign-in" : "forgot"); setFormError(""); setNotice(""); }}>
              {forgot ? "Back to sign in" : "Forgot password?"}
            </button>
          )}
        </form>
      </section>
    </div>
  )
}
