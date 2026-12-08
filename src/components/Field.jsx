export default function Field({ id, label, error, hint, className = "", children }) {
  const classes = ["field", error ? "field-invalid" : "", className].filter(Boolean).join(" ")
  return (
    <div className={classes}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error ? <p className="field-hint">{hint}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  )
}
