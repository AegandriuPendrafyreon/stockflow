import { useState } from "react"
import { testSupabaseConnection } from "../lib/connectionTest.js"

export default function ConnectionTest() {
  const [status, setStatus] = useState("idle")
  const [message, setMessage] = useState("")

  async function run() {
    setStatus("working")
    setMessage("")
    const result = await testSupabaseConnection()
    setStatus(result.ok ? "ok" : "error")
    setMessage(result.message)
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Supabase connection</h2>
          <p>Checks that StockFlow can reach your project. This does not create tables or change your inventory.</p>
        </div>
      </div>
      <div className="settings-form">
        <button type="button" className="btn btn-primary" onClick={run} disabled={status === "working"}>
          {status === "working" ? "Checking..." : "Test connection"}
        </button>
        {message ? <p className={status === "ok" ? "connection-ok" : "form-error"}>{message}</p> : null}
      </div>
    </section>
  )
}
