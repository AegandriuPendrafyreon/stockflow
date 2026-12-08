import { Package } from "lucide-react"

export default function LoadingScreen({ title, message, children }) {
  return (
    <div className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true"><Package size={18} /></span>
          <strong>StockFlow</strong>
        </div>
        <h1>{title}</h1>
        {message ? <p className="auth-copy">{message}</p> : null}
        {children}
      </section>
    </div>
  )
}
