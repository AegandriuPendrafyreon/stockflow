import { createContext, useContext, useEffect, useState } from "react"
import { isSupabaseConfigured, supabase } from "../lib/supabase.js"

const AuthContext = createContext(null)

function recoveryRequested() {
  const hash = window.location.hash.replace(/^#/, "")
  return new URLSearchParams(hash).get("type") === "recovery"
}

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

  async function signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { ok: false, error: error.message === "Invalid login credentials" ? "That email and password do not match." : error.message }
    return { ok: true }
  }

  async function signUp(email, password, businessName) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { business_name: businessName } },
    })
    if (error) return { ok: false, error: error.message }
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
    if (error) {
      const expired = /expired|invalid/i.test(error.message)
      return { ok: false, error: expired ? "That code is incorrect or expired. Request a new one." : error.message }
    }
    return { ok: true }
  }

  async function resendSignUpCode(email) {
    const { error } = await supabase.auth.resend({ type: "signup", email })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }

  async function requestPasswordReset(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`,
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }

  async function updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return { ok: false, error: error.message }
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
    <AuthContext.Provider value={{ configured: isSupabaseConfigured, session, loading, needsPasswordUpdate, signIn, signUp, confirmSignUp, resendSignUpCode, requestPasswordReset, updatePassword, deleteAccount, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error("useAuth must be used inside AuthProvider")
  return value
}
