import { useEffect, useState } from "react"
import { Menu, MessagesSquare } from "lucide-react"
import { PAGES } from "../data/navigation.js"
import { useInventory } from "../hooks/useInventory.jsx"
import { formatLongDate } from "../utils/format.js"
import { digestSeenToday } from "../utils/movements.js"
import Assistant from "./Assistant.jsx"
import DigestBanner from "./DigestBanner.jsx"
import Sidebar from "./Sidebar.jsx"

export default function Layout({ page, children, onNavigate }) {
  const [open, setOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [digestOpen, setDigestOpen] = useState(() => !digestSeenToday())
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "America/Chicago",
    }),
  )
  const { warning, alerts, settings } = useInventory()
  const current = PAGES.find((item) => item.id === page) ?? PAGES[0]
  const showDigest = digestOpen && settings.lowStockDigest !== false && alerts.length > 0 && page !== "reorder"

  useEffect(() => {
    document.title = `${current.label} · StockFlow`
  }, [current])

  useEffect(() => {
    setOpen(false)
  }, [page])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(
        new Date().toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
          timeZone: "America/Chicago",
        }),
      )
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <Sidebar page={page} open={open} onClose={() => setOpen(false)} />
      {open ? <button type="button" className="backdrop" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <div className="workspace">
        <header className="topbar">
          <button type="button" className="menu-button" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="topbar-copy">
            <h1>{current.label}</h1>
            <p>{current.description}</p>
          </div>
          <div className="desk-rail" aria-hidden="true">
            <span className="desk-live">LIVE</span>
            <span>{current.id}</span>
            <span>{clock} CT</span>
          </div>
          <div className="topbar-actions">
            <button type="button" className="btn btn-secondary assistant-launch" aria-label="Open assistant" onClick={() => setAssistantOpen(true)}>
              <MessagesSquare size={16} />
              <span>Assistant</span>
            </button>
            <p className="today">{formatLongDate(new Date())}</p>
          </div>
        </header>
        {warning ? <p className="storage-warning">{warning}</p> : null}
        {showDigest ? (
          <DigestBanner
            alerts={alerts}
            settings={settings}
            onOpenReorder={() => onNavigate("reorder")}
            onDismiss={() => setDigestOpen(false)}
          />
        ) : null}
        <main id="main" className="content">{children}</main>
      </div>
      {assistantOpen ? <Assistant onClose={() => setAssistantOpen(false)} onNavigate={onNavigate} /> : null}
    </div>
  )
}
