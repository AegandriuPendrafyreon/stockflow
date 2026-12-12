import { createContext, useContext, useEffect, useState } from "react"
import {
  getRememberPreference,
  isSupabaseConfigured,
  saveEmail,
  setRememberPreference,
  supabase,
} from "../lib/supabase.js"

const AuthContext = createContext(null)

function recoveryRequested() {
  const hash = window.location.hash.replace(/^#/, "")
  return new URLSearchParams(hash).get("type") === "recovery"
}

function friendlyAuthError(error, fallback = "Something went wrong. Try again.") {
  if (!error?.message) return fallback
  const message = error.message
  if (message === "Invalid login credentials") return "That email and password do not match."
  if (/email not confirmed/i.test(message)) return "Confirm your email with the code we sent, then sign in."
  if (/user already registered/i.test(message)) return "That email already has an account. Sign in instead."
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Wait a moment and try again."
  if (/provider is not enabled|unsupported provider/i.test(message)) {
    return "Google sign-in is not turned on yet in Supabase Auth providers."
  }
  if (/expired|invalid/i.test(message) && /otp|token|code/i.test(message)) {
    return "That code is incorrect or expired. Request a new one."
  }
  if (/error sending confirmation email|error sending magic link|error sending recovery email/i.test(message)) {
    return "MAIL_DELIVERY"
  }
  return message
}

export const MAIL_DELIVERY_COPY = "StockFlow could not send the email. The Brevo mail settings in Supabase need a short repair, then try again."

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [needsPasswordUpdate, setNeedsPasswordUpdate] = useState(recoveryRequested)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!supabase) return undefined

    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      setLoading(false)
      if (event === "PASSWORD_RECOVERY") setNeedsPasswordUpdate(true)
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  async function signIn(email, password, remember = true) {
    setRememberPreference(remember)
    if (remember) saveEmail(email)
    else saveEmail("")
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      const needsEmailConfirmation = /email not confirmed/i.test(error.message)
      return { ok: false, error: friendlyAuthError(error), needsEmailConfirmation }
    }
    return { ok: true }
  }

  async function signUp(email, password, businessName) {
    setRememberPreference(true)
    saveEmail(email)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { business_name: businessName },
        emailRedirectTo: `${window.location.origin}/`,
      },
    })
    if (error) return { ok: false, error: friendlyAuthError(error) }
    if (!data.session) {
      return { ok: true, needsEmailConfirmation: true }
    }
    return { ok: true }
  }

  async function confirmSignUp(email, token) {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: token.replace(/\s/g, ""),
      type: "signup",
    })
    if (error) return { ok: false, error: friendlyAuthError(error) }
    return { ok: true }
  }

  async function resendSignUpCode(email) {
    const { error } = await supabase.auth.resend({ type: "signup", email })
    if (error) return { ok: false, error: friendlyAuthError(error) }
    return { ok: true }
  }

  async function requestLoginCode(email) {
    saveEmail(email)
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    })
    if (error) return { ok: false, error: friendlyAuthError(error) }
    return { ok: true }
  }

  async function confirmLoginCode(email, token, remember = true) {
    setRememberPreference(remember)
    if (remember) saveEmail(email)
    else saveEmail("")
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: token.replace(/\s/g, ""),
      type: "email",
    })
    if (error) return { ok: false, error: friendlyAuthError(error) }
    return { ok: true }
  }

  async function signInWithGoogle() {
    setRememberPreference(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: "select_account" } },
    })
    if (error) return { ok: false, error: friendlyAuthError(error) }
    return { ok: true, redirected: true }
  }

  async function requestPasswordReset(email) {
    saveEmail(email)
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`,
    })
    if (error) return { ok: false, error: friendlyAuthError(error) }
    return { ok: true }
  }

  async function updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return { ok: false, error: friendlyAuthError(error) }
    setNeedsPasswordUpdate(false)
    if (window.location.hash.includes("type=recovery")) window.location.hash = "dashboard"
    return { ok: true }
  }

  async function deleteAccount() {
    const { error } = await supabase.rpc("delete_account")
    if (error) return { ok: false, error: error.message }
    await supabase.auth.signOut({ scope: "local" })
    setSession(null)
    setNeedsPasswordUpdate(false)
    return { ok: true }
  }

  async function signOut() {
    if (!supabase) return
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        session,
        loading,
        needsPasswordUpdate,
        rememberDefault: getRememberPreference(),
        signIn,
        signUp,
        confirmSignUp,
        resendSignUpCode,
        requestLoginCode,
        confirmLoginCode,
        signInWithGoogle,
        requestPasswordReset,
        updatePassword,
        deleteAccount,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error("useAuth must be used inside AuthProvider")
  return value
}
