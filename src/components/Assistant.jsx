import { useEffect, useRef, useState } from "react"
import { Send, X } from "lucide-react"
import { askAssistant, openingBrief } from "../lib/assistant.js"
import { useInventory } from "../hooks/useInventory.jsx"
import { formatNumber } from "../utils/format.js"

function snapshotOf(inventory) {
  return {
    products: inventory.products,
    categories: inventory.categories,
    movements: inventory.movements,
    settings: inventory.settings,
  }
}

export default function Assistant({ onClose, onNavigate }) {
  const inventory = useInventory()
  const opening = useRef(null)
  if (!opening.current) opening.current = openingBrief(snapshotOf(inventory))
  const [messages, setMessages] = useState(() => [{ role: "assistant", text: opening.current.reply }])
  const [suggestions, setSuggestions] = useState(opening.current.suggestions)
  const [pending, setPending] = useState(null)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const inputRef = useRef(null)
  const threadRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const node = threadRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, pending, busy])

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  function apply(actions) {
    for (const action of actions || []) {
      if (action.type === "filter") inventory.updateFilters(action.patch)
      if (action.type === "navigate") onNavigate(action.page)
    }
  }

  function push(role, text) {
    setMessages((current) => [...current, { role, text }])
  }

  async function confirm(next) {
    setBusy(true)
    const saved = await inventory.recordMovement({
      productId: next.productId,
      type: next.type,
      kind: next.kind || (next.type === "removal" ? "sale" : "receipt"),
      quantity: String(next.quantity),
      date: next.date,
      reason: next.reason,
    })
    setBusy(false)
    if (!saved.ok) {
      const message = saved.errors?.form || saved.errors?.quantity || saved.error || "Could not record that movement."
      push("assistant", message)
      return
    }
    const verb = saved.kind || (saved.type === "addition" ? "receipt" : "sale")
    push("assistant", `Recorded a ${String(verb).replaceAll("_", " ")} of ${formatNumber(saved.quantity)} for ${saved.productName}. New quantity: ${formatNumber(saved.nextQuantity)}.`)
    setPending(null)
    setSuggestions(["Show recent movements", "What's low?"])
  }

  async function submit(text) {
    const question = text.trim()
    if (!question || busy) return
    setDraft("")
    push("user", question)
    const result = askAssistant(question, snapshotOf(inventory), { pending })
    apply(result.actions)
    if (result.confirmPending && result.pending) {
      await confirm(result.pending)
      return
    }
    if (result.reply) push("assistant", result.reply)
    setSuggestions(result.suggestions || [])
    setPending(result.pending || null)
  }

  return (
    <div className="assistant-layer">
      <button type="button" className="assistant-backdrop" aria-label="Close assistant" onClick={onClose} />
      <section className="assistant-panel" role="dialog" aria-modal="true" aria-labelledby="assistant-title">
        <header className="assistant-header">
          <div>
            <h2 id="assistant-title">Assistant</h2>
            <p>Answers from this account. Stock changes wait for confirmation.</p>
          </div>
          <button type="button" className="icon-button" aria-label="Close assistant" onClick={onClose}>
            <X size={16} />
          </button>
        </header>
        <div className="assistant-thread" ref={threadRef}>
          {messages.map((message, index) => (
            <p key={`${message.role}-${index}`} className={message.role === "user" ? "assistant-bubble user" : "assistant-bubble"}>
              {message.text}
            </p>
          ))}
          {busy ? <p className="assistant-bubble">Recording that movement…</p> : null}
        </div>
        {suggestions.length ? (
          <div className="assistant-suggestions">
            {suggestions.map((suggestion) => (
              <button key={suggestion} type="button" className="assistant-chip" onClick={() => submit(suggestion)} disabled={busy}>
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}
        <form
          className="assistant-form"
          onSubmit={(event) => {
            event.preventDefault()
            submit(draft)
          }}
        >
          <label className="sr-only" htmlFor="assistant-input">Message the assistant</label>
          <input
            id="assistant-input"
            ref={inputRef}
            value={draft}
            placeholder="Ask about stock, or record a movement"
            onChange={(event) => setDraft(event.target.value)}
            disabled={busy}
          />
          <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()} aria-label="Send">
            <Send size={16} />
          </button>
        </form>
      </section>
    </div>
  )
}
