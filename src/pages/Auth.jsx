import { useEffect, useState } from "react"
import { ArrowRight, Eye, EyeOff, Package } from "lucide-react"
import Field from "../components/Field.jsx"
import { MAIL_DELIVERY_COPY, useAuth } from "../hooks/useAuth.jsx"
import { getSavedEmail } from "../lib/supabase.js"

const TICKER = [
  ["SKU-1042", "+12", "up"],
  ["SKU-0881", "-3", "down"],
  ["SKU-2210", "+40", "up"],
  ["SKU-0199", "0", "flat"],
  ["SKU-5501", "-1", "down"],
  ["SKU-3044", "+8", "up"],
]

const TERMS = `StockFlow is inventory software for your business. You own the catalog and movements you enter. Keep your password private. Do not use StockFlow for unlawful stock or records. We may remove accounts that abuse the service or other users. You can delete your account from Settings.`

const PRIVACY = `StockFlow stores your account email, business name, products, categories, and stock movements in your Supabase project. Session tokens stay in this browser. We do not sell your inventory data. Auth emails are sent through the mail service connected to your project. Contact the account owner for a data export or deletion.`

function passwordScore(value) {
  let score = 0
  if (value.length >= 8) score += 1
  if (value.length >= 12) score += 1
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1
  if (/\d/.test(value)) score += 1
  if (/[^A-Za-z0-9]/.test(value)) score += 1
  return Math.min(score, 4)
}

const STRENGTH = ["Too short", "Weak", "Fair", "Good", "Strong"]

export default function Auth() {
  const {
    signIn,
    signUp,
    confirmSignUp,
    resendSignUpCode,
    requestLoginCode,
    confirmLoginCode,
    signInWithGoogle,
    requestPasswordReset,
    rememberDefault,
  } = useAuth()
  const [mode, setMode] = useState("sign-in")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [businessName, setBusinessName] = useState("")
  const [code, setCode] = useState("")
  const [remember, setRemember] = useState(true)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const [legal, setLegal] = useState(null)
  const [googleEnabled, setGoogleEnabled] = useState(null)
  const [deskTime, setDeskTime] = useState(() => new Date())

  useEffect(() => {
    setEmail(getSavedEmail())
    setRemember(rememberDefault)
  }, [rememberDefault])

  useEffect(() => {
    const timer = window.setInterval(() => setDeskTime(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const url = import.meta.env.VITE_SUPABASE_URL
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
    if (!url || !key) {
      setGoogleEnabled(false)
      return undefined
    }
    let active = true
    fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })
      .then((response) => response.json())
      .then((data) => {
        if (active) setGoogleEnabled(Boolean(data?.external?.google))
      })
      .catch(() => {
        if (active) setGoogleEnabled(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (resendIn <= 0) return undefined
    const timer = window.setTimeout(() => setResendIn((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  function selectMode(next) {
    setMode(next)
    setFormError("")
    setNotice("")
    setErrors({})
    setCode("")
    setPassword("")
    setConfirmPassword("")
    setAcceptedTerms(false)
    setShowPassword(false)
    setShowConfirm(false)
  }

  function validate() {
    const next = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Enter a valid email address."
    if (mode === "sign-up" || mode === "sign-in") {
      if (password.length < 8) next.password = "Use at least 8 characters."
    }
    if (mode === "sign-up") {
      if (businessName.trim().length > 60) next.businessName = "Use 60 characters or fewer."
      if (password !== confirmPassword) next.confirmPassword = "Those passwords do not match."
      if (!acceptedTerms) next.terms = "Accept the terms to create an account."
    }
    if (mode === "code-login" || mode === "forgot") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Enter a valid email address."
    }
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
    let result
    if (mode === "sign-in") result = await signIn(email.trim(), password, remember)
    else if (mode === "forgot") result = await requestPasswordReset(email.trim())
    else if (mode === "code-login") result = await requestLoginCode(email.trim())
    else result = await signUp(email.trim(), password, businessName.trim())
    setBusy(false)

    if (!result.ok) {
      setFormError(result.error)
      if (result.needsEmailConfirmation) {
        setMode("confirm")
        setNotice("Enter the confirmation code from your email.")
      }
      return
    }
    if (mode === "forgot") {
      setNotice("If that email has an account, a reset link is on its way.")
      return
    }
    if (mode === "code-login") {
      setCode("")
      setMode("confirm-login")
      setResendIn(30)
      setNotice("Check your email for a login code.")
      return
    }
    if (result.needsEmailConfirmation) {
      setCode("")
      setMode("confirm")
      setResendIn(30)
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
    const result = mode === "confirm-login"
      ? await confirmLoginCode(email.trim(), token, remember)
      : await confirmSignUp(email.trim(), token)
    setBusy(false)
    if (!result.ok) setFormError(result.error)
  }

  async function handleResend() {
    if (resendIn > 0) return
    setFormError("")
    setNotice("")
    setBusy(true)
    const result = mode === "confirm-login"
      ? await requestLoginCode(email.trim())
      : await resendSignUpCode(email.trim())
    setBusy(false)
    if (!result.ok) setFormError(result.error)
    else {
      setNotice("A new code is on its way.")
      setResendIn(30)
    }
  }

  async function handleGoogle() {
    setFormError("")
    setNotice("")
    if (googleEnabled === false) {
      setFormError("GOOGLE_DISABLED")
      return
    }
    setBusy(true)
    const result = await signInWithGoogle()
    setBusy(false)
    if (!result.ok) setFormError(result.error)
  }

  const creating = mode === "sign-up"
  const forgot = mode === "forgot"
  const confirming = mode === "confirm" || mode === "confirm-login"
  const codeLogin = mode === "code-login"
  const strength = passwordScore(password)
  const title = confirming
    ? "Enter your code"
    : forgot
      ? "Reset your password"
      : codeLogin
        ? "Email a login code"
        : creating
          ? "Create your account"
          : "Login"

  const copy = confirming
    ? `We emailed a code to ${email}. Type it here. There is no link to click.`
    : forgot
      ? "We will email a link that lets you choose a new password on this site."
      : codeLogin
        ? "We email a one-time code. No password is used for this sign-in."
        : creating
          ? "A new account starts empty. We email you a code to confirm it."
          : "Your products, movements, and settings are loaded from your account."

  const clock = deskTime.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "America/Chicago",
  })
  const sessionLabel = confirming ? "VERIFY" : creating ? "OPEN" : forgot || codeLogin ? "RECOVER" : "LOGIN"

  return (
    <div className="gate">
      <section className="gate-stage" aria-label="StockFlow entrance">
        <div className="gate-plane" aria-hidden="true">
          <div className="gate-grid" />
          <div className="gate-vignette" />
          <div className="gate-scan" />
          <div className="gate-beam" />
        </div>

        <header className="gate-bar">
          <div className="gate-brand">
            <span className="brand-mark" aria-hidden="true"><Package size={18} /></span>
            <div className="gate-brand-text">
              <strong>StockFlow</strong>
              <span>Inventory desk</span>
            </div>
          </div>
          <div className="gate-rail" aria-hidden="true">
            <span className="gate-live">LIVE</span>
            <span>{sessionLabel}</span>
            <span>{clock} CT</span>
          </div>
          <div className="gate-actions">
            <button type="button" className={mode === "sign-in" ? "gate-login active" : "gate-login"} onClick={() => selectMode("sign-in")}>Login</button>
            <button type="button" className="btn btn-primary" onClick={() => selectMode("sign-up")}>Sign up</button>
          </div>
        </header>

        <div className="gate-hero">
          <div className="gate-copy">
            <p className="gate-wordmark">StockFlow</p>
            <h1>Terminal for the stock you hold.</h1>
            <p className="gate-lead">Receipts, issues, and value on one desk. The count stays tied to the ledger.</p>
            <div className="gate-cta">
              <button type="button" className="btn btn-primary" onClick={() => selectMode("sign-up")}>
                Open an account <ArrowRight size={16} />
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => selectMode("sign-in")}>Login</button>
            </div>
            <dl className="gate-readout">
              <div>
                <dt>Book</dt>
                <dd>Append-only</dd>
              </div>
              <div>
                <dt>Catalog</dt>
                <dd>Starts empty</dd>
              </div>
              <div>
                <dt>Desk</dt>
                <dd>Live marks</dd>
              </div>
            </dl>
          </div>

          <section className="auth-card gate-panel" aria-labelledby="gate-form-title">
            <div className="gate-panel-head">
              <span className="gate-panel-tag">Secure session</span>
              <span className="gate-panel-mark" aria-hidden="true">{sessionLabel}</span>
            </div>
            <h2 id="gate-form-title">{title}</h2>
            <p className="auth-copy">{copy}</p>

            {forgot || confirming || codeLogin ? null : (
              <div className="segmented auth-toggle" role="tablist" aria-label="Account action">
                <button type="button" className={mode === "sign-in" ? "active" : ""} onClick={() => selectMode("sign-in")}>Login</button>
                <button type="button" className={mode === "sign-up" ? "active" : ""} onClick={() => selectMode("sign-up")}>Sign up</button>
              </div>
            )}

            {forgot || confirming || codeLogin ? null : (
              <>
                <button type="button" className="btn btn-secondary auth-oauth" disabled={busy} onClick={handleGoogle}>
                  Continue with Google
                </button>
                <div className="auth-divider" role="separator"><span>or use email</span></div>
              </>
            )}

            <form onSubmit={confirming ? handleConfirm : handleSubmit} noValidate className="auth-form">
              {formError === "MAIL_DELIVERY" ? (
                <div className="auth-mail-help" role="alert">
                  <p>{MAIL_DELIVERY_COPY}</p>
                  <ol>
                    <li>Open Brevo → Settings → SMTP &amp; API → Generate a new <strong>Standard</strong> SMTP key and copy the full value once.</li>
                    <li>Open Supabase → Authentication → Emails → SMTP Settings.</li>
                    <li>Username = Brevo <strong>Login</strong> (often ends in @smtp-brevo.com). Password = that full SMTP key, pasted with no spaces.</li>
                    <li>Sender email = your verified StockFlow address. Host <code>smtp-relay.brevo.com</code>, port <code>587</code>.</li>
                    <li>Confirm signup template body should include <code>{"{{ .Token }}"}</code> only, then Save and try again.</li>
                  </ol>
                  <p>
                    <a href="https://supabase.com/dashboard/project/roxbytivocrknueoyfvk/auth/smtp" target="_blank" rel="noreferrer">Open SMTP settings</a>
                    {" · "}
                    <a href="https://app.brevo.com/settings/keys/smtp" target="_blank" rel="noreferrer">Open Brevo SMTP keys</a>
                  </p>
                </div>
              ) : formError === "GOOGLE_DISABLED" ? (
                <div className="auth-mail-help" role="alert">
                  <p>Google sign-in is not turned on in Supabase yet.</p>
                  <ol>
                    <li>Create a Google Cloud OAuth <strong>Web</strong> client.</li>
                    <li>Add redirect URI <code>https://roxbytivocrknueoyfvk.supabase.co/auth/v1/callback</code>.</li>
                    <li>Paste the Client ID and Secret into Supabase → Authentication → Providers → Google, then enable it.</li>
                    <li>Add <code>https://stockflow-wheat-psi.vercel.app</code> under Redirect URLs.</li>
                  </ol>
                  <p>
                    <a href="https://supabase.com/dashboard/project/roxbytivocrknueoyfvk/auth/providers" target="_blank" rel="noreferrer">Open Auth providers</a>
                  </p>
                </div>
              ) : formError ? <p className="form-error" role="alert">{formError}</p> : null}
              {notice ? <p className="auth-note" role="status">{notice}</p> : null}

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
                  <input id="email" type="email" value={email} autoComplete="email" autoFocus={!creating} onChange={(event) => setEmail(event.target.value)} />
                </Field>
              )}

              {forgot || confirming || codeLogin ? null : (
                <Field id="password" label="Password" error={errors.password} hint={creating ? "At least 8 characters. Mix letters and numbers for a stronger password." : undefined}>
                  <div className="password-field">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      autoComplete={creating ? "new-password" : "current-password"}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                    <button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)}>
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </Field>
              )}

              {creating ? (
                <>
                  <div className={`password-strength strength-${strength}`} aria-live="polite">
                    <span />
                    <span />
                    <span />
                    <span />
                    <em>{password ? STRENGTH[strength] : "Password strength"}</em>
                  </div>
                  <Field id="confirm-password" label="Confirm password" error={errors.confirmPassword}>
                    <div className="password-field">
                      <input
                        id="confirm-password"
                        type={showConfirm ? "text" : "password"}
                        value={confirmPassword}
                        autoComplete="new-password"
                        onChange={(event) => setConfirmPassword(event.target.value)}
                      />
                      <button type="button" className="password-toggle" aria-label={showConfirm ? "Hide password" : "Show password"} onClick={() => setShowConfirm((value) => !value)}>
                        {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </Field>
                </>
              ) : null}

              {mode === "sign-in" ? (
                <label className="auth-check">
                  <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
                  <span>Stay signed in on this device</span>
                </label>
              ) : null}

              {creating ? (
                <div className="auth-legal-block">
                  <label className="auth-check">
                    <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />
                    <span>
                      I agree to the{" "}
                      <button type="button" className="text-button inline-legal" onClick={() => setLegal("terms")}>Terms</button>
                      {" "}and{" "}
                      <button type="button" className="text-button inline-legal" onClick={() => setLegal("privacy")}>Privacy</button>
                      .
                    </span>
                  </label>
                  {errors.terms ? <p className="field-error">{errors.terms}</p> : null}
                </div>
              ) : null}

              {mode === "confirm-login" ? (
                <label className="auth-check">
                  <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
                  <span>Stay signed in on this device</span>
                </label>
              ) : null}

              <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
                {busy
                  ? "Please wait..."
                  : confirming
                    ? "Confirm code"
                    : forgot
                      ? "Send reset link"
                      : codeLogin
                        ? "Send login code"
                        : creating
                          ? "Create account"
                          : "Login"}
              </button>

              {confirming ? (
                <>
                  <button type="button" className="text-button auth-switch" disabled={busy || resendIn > 0} onClick={handleResend}>
                    {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                  </button>
                  <button type="button" className="text-button auth-switch" onClick={() => selectMode(mode === "confirm-login" ? "code-login" : "sign-up")}>
                    Use a different email
                  </button>
                </>
              ) : null}

              {mode === "sign-in" ? (
                <div className="auth-links">
                  <button type="button" className="text-button auth-switch" onClick={() => selectMode("forgot")}>Forgot password?</button>
                  <button type="button" className="text-button auth-switch" onClick={() => selectMode("code-login")}>Email me a login code</button>
                </div>
              ) : null}

              {forgot || codeLogin ? (
                <button type="button" className="text-button auth-switch" onClick={() => selectMode("sign-in")}>Back to login</button>
              ) : null}

              {creating ? (
                <button type="button" className="text-button auth-switch" onClick={() => selectMode("sign-in")}>Already have an account? Login</button>
              ) : null}
            </form>
          </section>
        </div>

        <div className="gate-tape-rail" aria-hidden="true">
          <ul className="gate-tape">
            {[...TICKER, ...TICKER].map(([sku, change, tone], index) => (
              <li key={`${sku}-${index}`} className={`tone-${tone}`}>
                <span>{sku}</span>
                <strong>{change}</strong>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {legal ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setLegal(null)}>
          <section className="modal auth-legal-modal" role="dialog" aria-modal="true" aria-labelledby="legal-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="legal-title">{legal === "terms" ? "Terms of use" : "Privacy"}</h2>
            <p>{legal === "terms" ? TERMS : PRIVACY}</p>
            <button type="button" className="btn btn-primary" onClick={() => setLegal(null)}>Close</button>
          </section>
        </div>
      ) : null}
    </div>
  )
}
