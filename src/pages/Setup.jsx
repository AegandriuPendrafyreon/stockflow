import { useState } from "react"
import { Package } from "lucide-react"

const ENV_SAMPLE = `VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=`

export default function Setup() {
  const [copyState, setCopyState] = useState("idle")

  async function copySample() {
    try {
      await navigator.clipboard.writeText(ENV_SAMPLE)
      setCopyState("copied")
    } catch {
      setCopyState("failed")
    }
  }

  return (
    <div className="auth-screen">
      <section className="auth-card setup-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true"><Package size={18} /></span>
          <strong>StockFlow</strong>
        </div>
        <h1>Connect Supabase</h1>
        <p className="auth-copy">StockFlow stays on this screen until the Supabase URL and publishable key are set. It does not open a browser-only catalog.</p>
        <ol className="setup-steps">
          <li>Create a project at <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">supabase.com/dashboard</a>.</li>
          <li>Open Project Settings, then API. Copy the Project URL and the publishable key.</li>
          <li>Open <code>.env.local</code> in the StockFlow folder and replace the two placeholder values.</li>
          <li>In the Supabase SQL Editor, run <code>supabase/schema.sql</code> once. If this project already had tables, that file is safe to run again.</li>
          <li>Stop the dev server and run <code>npm run dev</code> again, then sign in.</li>
        </ol>
        <pre className="env-sample">{ENV_SAMPLE}</pre>
        <button type="button" className="btn btn-secondary" onClick={copySample}>{copyState === "copied" ? "Copied" : "Copy example"}</button>
        {copyState === "failed" ? <p className="auth-note">Copy is blocked in this browser. Select the example above and copy it yourself.</p> : null}
        <p className="auth-note">The publishable key is meant for the browser. Leave the secret key and the service role key out of this file.</p>
      </section>
    </div>
  )
}
