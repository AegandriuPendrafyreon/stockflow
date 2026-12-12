import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

const REMEMBER_KEY = "stockflow.remember"
const EMAIL_KEY = "stockflow.last-email"

function isUsableUrl(value) {
  try {
    const parsed = new URL(value)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

const placeholderUrl = !url || url.includes("YOUR_PROJECT_URL") || url.includes("your-project-id")
const placeholderKey = !publishableKey || publishableKey.includes("YOUR_PUBLISHABLE_KEY") || publishableKey.includes("your-anon-key")

export const isSupabaseConfigured = isUsableUrl(url) && !placeholderUrl && !placeholderKey

export const tablesEnabled = true

export function getRememberPreference() {
  return localStorage.getItem(REMEMBER_KEY) !== "0"
}

export function setRememberPreference(remember) {
  localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0")
}

export function getSavedEmail() {
  return localStorage.getItem(EMAIL_KEY) || ""
}

export function saveEmail(email) {
  if (email) localStorage.setItem(EMAIL_KEY, email)
  else localStorage.removeItem(EMAIL_KEY)
}

const authStorage = {
  getItem(key) {
    if (getRememberPreference()) return localStorage.getItem(key)
    return sessionStorage.getItem(key) ?? localStorage.getItem(key)
  },
  setItem(key, value) {
    if (getRememberPreference()) {
      localStorage.setItem(key, value)
      sessionStorage.removeItem(key)
      return
    }
    sessionStorage.setItem(key, value)
    localStorage.removeItem(key)
  },
  removeItem(key) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  },
}

export const supabase = isSupabaseConfigured
  ? createClient(url, publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: authStorage,
      },
    })
  : null
