import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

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

export const supabase = isSupabaseConfigured ? createClient(url, publishableKey) : null
