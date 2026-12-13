import { formatMoney, formatNumber } from "../utils/format.js"

function pathFrom(values, width, height, pad) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const innerW = width - pad * 2
  const innerH = height - pad * 2
  return values.map((value, index) => {
    const x = pad + (values.length === 1 ? innerW / 2 : (index / (values.length - 1)) * innerW)
    const y = pad + innerH - ((value - min) / span) * innerH
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`
  }).join(" ")
}

export default function BookChart({ series, currency }) {
  if (!series?.length) return null

  const width = 720
  const height = 220
  const pad = 12
  const books = series.map((point) => point.book)
  const units = series.map((point) => point.units)
  const first = series[0]
  const last = series[series.length - 1]
  const delta = last.book - first.book
  const up = delta >= 0
  const bookPath = pathFrom(books, width, height, pad)
  const area = `${bookPath} L${width - pad},${height - pad} L${pad},${height - pad} Z`
  const unitPath = pathFrom(units, width, height, pad)

  return (
    <article className="panel chart-panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker"><span>Chart</span><strong>30 sessions</strong></p>
          <h2>Book value</h2>
          <p>Marked at today’s unit cost. Quantity is the second line.</p>
        </div>
        <div className="chart-readout">
          <strong>{formatMoney(last.book, currency)}</strong>
          <span className={up ? "qty-up" : "qty-down"}>
            {up ? "+" : "−"}{formatMoney(Math.abs(delta), currency)}
          </span>
          <small>{formatNumber(last.units)} units</small>
        </div>
      </div>
      <div className="chart-frame">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Inventory book value over the last 30 days">
          <defs>
            <linearGradient id="book-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={up ? "#22c55e" : "#ef4444"} stopOpacity="0.28" />
              <stop offset="100%" stopColor={up ? "#22c55e" : "#ef4444"} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#book-fill)" />
          <path d={bookPath} fill="none" stroke={up ? "#22c55e" : "#ef4444"} strokeWidth="2.5" />
          <path d={unitPath} fill="none" stroke="#9a9a9a" strokeWidth="1.5" strokeDasharray="4 4" />
        </svg>
        <div className="chart-axis">
          <span>{first.date}</span>
          <span>{last.date}</span>
        </div>
      </div>
    </article>
  )
}
