import { Mail, X } from "lucide-react"
import { digestMailto, markDigestSeenToday } from "../utils/movements.js"
import { formatNumber } from "../utils/format.js"

export default function DigestBanner({ alerts, settings, onOpenReorder, onDismiss }) {
  if (!alerts?.length) return null

  function emailDigest() {
    window.location.href = digestMailto(alerts, {
      businessName: settings.businessName || "StockFlow",
      currency: settings.currency || "USD",
    })
  }

  function dismiss() {
    markDigestSeenToday()
    onDismiss?.()
  }

  return (
    <div className="digest-banner" role="status">
      <div>
        <strong>{formatNumber(alerts.length)} low-stock mark{alerts.length === 1 ? "" : "s"}</strong>
        <p>Open Reorder to receive, or email yourself today’s digest.</p>
      </div>
      <div className="digest-actions">
        <button type="button" className="btn btn-primary" onClick={onOpenReorder}>Reorder</button>
        <button type="button" className="btn btn-secondary" onClick={emailDigest}>
          <Mail size={16} /> Email digest
        </button>
        <button type="button" className="icon-button" aria-label="Dismiss digest" onClick={dismiss}>
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
