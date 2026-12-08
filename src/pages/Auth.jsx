import { useState } from "react"
import { Package } from "lucide-react"
import Field from "../components/Field.jsx"
import { useAuth } from "../hooks/useAuth.jsx"

export default function Auth() {
  const { signIn, signUp, confirmSignUp, resendSignUpCode, requestPasswordReset } = useAuth()
  const [mode, setMode] = useState("sign-in")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [businessName, setBusinessName] = useState("")
  const [code, setCode] = useState("")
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
      setCode("")
      setMode("confirm")
    }
  }

  async function handleConfirm(event) {
    event.preventDefault()
    const token = code.replace(/\s/g, "")
    setFormError("")
    setNotice("")
    if (!/^\d{6,10}$/.test(token)) {
      setErrors({ code: "Enter the code from the email." })
      return
    }
    setErrors({})
    setBusy(true)
    const result = await confirmSignUp(email.trim(), token)
    setBusy(false)
    if (!result.ok) setFormError(result.error)
  }

  async function handleResend() {
    setFormError("")
    setNotice("")
    setBusy(true)
    const result = await resendSignUpCode(email.trim())
    setBusy(false)
    if (!result.ok) setFormError(result.error)
    else setNotice("A new code is on its way.")
  }

  const creating = mode === "sign-up"
  const forgot = mode === "forgot"
  const confirming = mode === "confirm"

  return (
    <div className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true"><Package size={18} /></span>
          <strong>StockFlow</strong>
        </div>
        <h1>{confirming ? "Enter your code" : forgot ? "Reset your password" : creating ? "Create your account" : "Sign in"}</h1>
        <p className="auth-copy">
          {confirming
            ? `We emailed a code to ${email}. Type it here to open the account. There is no link to click.`
            : forgot
            ? "We will email a link that lets you choose a new password."
            : creating
              ? "A new account starts empty. We email you a code to confirm it. You can add your own products, or load the demo catalog later from Settings."
              : "Your products, movements, and settings are loaded from your account."}
        </p>
        {forgot || confirming ? null : (
          <div className="segmented auth-toggle" role="tablist" aria-label="Account action">
            <button type="button" className={mode === "sign-in" ? "active" : ""} onClick={() => setMode("sign-in")}>Sign in</button>
            <button type="button" className={mode === "sign-up" ? "active" : ""} onClick={() => setMode("sign-up")}>Create account</button>
          </div>
        )}
        <form onSubmit={confirming ? handleConfirm : handleSubmit} noValidate className="auth-form">
          {formError ? <p className="form-error">{formError}</p> : null}
          {notice ? <p className="auth-note">{notice}</p> : null}
          {confirming ? (
            <Field id="signup-code" label="Confirmation code" error={errors.code}>
              <input id="signup-code" className="auth-code" value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={10} autoFocus onChange={(event) => setCode(event.target.value)} />
            </Field>
          ) : null}
          {creating ? (
            <Field id="business-name" label="Business name (optional)" error={errors.businessName}>
              <input id="business-name" value={businessName} maxLength={60} autoComplete="organization" onChange={(event) => setBusinessName(event.target.value)} />
            </Field>
          ) : null}
          {confirming ? null : (
            <Field id="email" label="Email" error={errors.email}>
              <input id="email" type="email" value={email} autoComplete="email" autoFocus onChange={(event) => setEmail(event.target.value)} />
            </Field>
          )}
          {forgot || confirming ? null : (
            <Field id="password" label="Password" error={errors.password} hint={creating ? "At least 8 characters." : undefined}>
              <input id="password" type="password" value={password} autoComplete={creating ? "new-password" : "current-password"} onChange={(event) => setPassword(event.target.value)} />
            </Field>
          )}
          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy ? "Please wait..." : confirming ? "Confirm code" : forgot ? "Send reset link" : creating ? "Create account" : "Sign in"}
          </button>
          {confirming ? (
            <>
              <button type="button" className="text-button auth-switch" disabled={busy} onClick={handleResend}>Resend code</button>
              <button type="button" className="text-button auth-switch" onClick={() => { setMode("sign-up"); setCode(""); setFormError(""); setNotice(""); }}>Use a different email</button>
            </>
          ) : null}
          {creating || confirming ? null : (
            <button type="button" className="text-button auth-switch" onClick={() => { setMode(forgot ? "sign-in" : "forgot"); setFormError(""); setNotice(""); }}>
              {forgot ? "Back to sign in" : "Forgot password?"}
            </button>
          )}
        </form>
      </section>
    </div>
  )
}
