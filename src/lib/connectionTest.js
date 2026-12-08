export async function testSupabaseConnection() {
  try {
    const { supabase } = await import("./supabaseClient.js")
    const url = String(import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "")
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    const response = await fetch(`${url}/auth/v1/health`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    })

    if (response.status === 401 || response.status === 403) {
      return { ok: false, message: "Supabase rejected the publishable key. Copy the publishable key again, save .env.local, and restart the dev server." }
    }
    if (!response.ok) {
      return { ok: false, message: "StockFlow could not reach that Supabase project. Check the Project URL, then restart the dev server." }
    }

    const { error } = await supabase.auth.getSession()
    if (error) return { ok: false, message: error.message }
    return { ok: true, message: "Connected. StockFlow reached your Supabase project. No inventory tables were created." }
  } catch (error) {
    const message = error?.message || "Could not reach Supabase."
    if (message.includes("Missing Supabase") || message.includes("Invalid supabaseUrl")) {
      return { ok: false, message: "Add your Project URL and publishable key in .env.local, then stop the dev server and run npm run dev again." }
    }
    return { ok: false, message }
  }
}
