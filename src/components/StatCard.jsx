export default function StatCard({ label, value, hint, icon: Icon, tone = "blue", onClick }) {
  const content = (
    <>
      <div>
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value}</p>
        {hint ? <p className="stat-hint">{hint}</p> : null}
      </div>
      <span className={`stat-icon tone-${tone}`}>
        <Icon size={20} />
      </span>
    </>
  )

  if (onClick) {
    return (
      <button type="button" className="stat-card stat-button" onClick={onClick}>
        {content}
      </button>
    )
  }

  return <article className="stat-card">{content}</article>
}
