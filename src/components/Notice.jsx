import { X } from "lucide-react"

export default function Notice({ children, onDismiss }) {
  if (!children) return null
  return (
    <div className="notice" role="status">
      <div className="notice-body">{children}</div>
      {onDismiss ? (
        <button type="button" className="icon-button" onClick={onDismiss} aria-label="Dismiss message">
          <X size={16} />
        </button>
      ) : null}
    </div>
  )
}
