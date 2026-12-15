import { AlertTriangle, ArrowLeftRight, Boxes, CircleDollarSign, Package, PackageX } from "lucide-react"
import { useMemo } from "react"
import BookChart from "../components/BookChart.jsx"
import EmptyState from "../components/EmptyState.jsx"
import StatCard from "../components/StatCard.jsx"
import StatusBadge from "../components/StatusBadge.jsx"
import { DEFAULT_FILTERS, useInventory } from "../hooks/useInventory.jsx"
import { buildBookSeries } from "../utils/bookSeries.js"
import { formatMoney, formatNumber, formatShare, formatDate } from "../utils/format.js"
import { movementKindLabel } from "../utils/movements.js"

export default function Dashboard({ onNavigate }) {
  const { products, movements, stats, alerts, categorySummaries, settings, updateFilters } = useInventory()
  const recent = movements.slice(0, 6)
  const topProducts = [...products].sort((a, b) => b.inventoryValue - a.inventoryValue).slice(0, 5)
  const series = useMemo(() => buildBookSeries(products, movements, { days: 30 }), [products, movements])

  function openInventory(status, search = "") {
    updateFilters({ ...DEFAULT_FILTERS, status, search })
    onNavigate("inventory")
  }

  return (
    <div className="page desk-page">
      <section className="stats-grid" aria-label="Desk marks">
        <StatCard label="Book" value={formatMoney(stats.totalValue, settings.currency)} hint={`${formatNumber(stats.totalUnits)} units at cost`} icon={Package} tone="blue" onClick={() => onNavigate("reports")} />
        <StatCard label="Mark" value={formatMoney(stats.retailValue ?? stats.totalValue, settings.currency)} hint="Quantity × selling price" icon={CircleDollarSign} tone="green" onClick={() => onNavigate("reports")} />
        <StatCard label="Spread" value={formatMoney(stats.spread ?? 0, settings.currency)} hint="Mark minus book" icon={AlertTriangle} tone={(stats.spread ?? 0) >= 0 ? "green" : "red"} onClick={() => onNavigate("reports")} />
        <StatCard label="Flat / out" value={formatNumber(stats.outOfStock)} hint={`${formatNumber(stats.lowStock)} low`} icon={PackageX} tone="red" onClick={() => openInventory("out")} />
      </section>

      {products.length > 0 ? <BookChart series={series} currency={settings.currency} /> : null}

      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker"><span>Tape</span><strong>Last prints</strong></p>
              <h2>Recent stock movements</h2>
              <p>Latest receipts and issues.</p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate("movements")}>View all</button>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="No movements yet" message="Record a receipt or a sale and it will show up here." />
          ) : (
            <ul className="movement-list">
              {recent.map((movement) => (
                <li key={movement.id}>
                  <span className={movement.type === "addition" ? "move-icon addition" : "move-icon removal"}>
                    <ArrowLeftRight size={16} />
                  </span>
                  <div>
                    <strong>{movement.productName}</strong>
                    <p>{movementKindLabel(movement)} · {movement.reason}</p>
                  </div>
                  <div className="movement-meta">
                    <span className={movement.type === "addition" ? "qty-up" : "qty-down"}>
                      {movement.type === "addition" ? "+" : "−"}{formatNumber(movement.quantity)}
                    </span>
                    <time dateTime={movement.date}>{formatDate(movement.date)}</time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker"><span>Watchlist</span><strong>Alerts</strong></p>
              <h2>Low-stock notifications</h2>
              <p>Items that need a reorder, including items with none left.</p>
            </div>
            {alerts.length > 0 ? (
              <button type="button" className="btn btn-secondary" onClick={() => onNavigate("reorder")}>Reorder</button>
            ) : null}
          </div>
          {alerts.length === 0 ? (
            <EmptyState title="All stock looks healthy" message="Nothing is at or below its minimum." />
          ) : (
            <>
              <ul className="alert-list">
                {alerts.slice(0, 5).map((product) => (
                  <li key={product.id}>
                    <button type="button" onClick={() => openInventory("all", product.sku)}>
                      <StatusBadge status={product.status} />
                      <span>
                        <strong>{product.name}</strong>
                        <small>{product.sku} · {product.quantity} on hand · min {product.minStock}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {alerts.length > 5 ? (
                <button type="button" className="text-button" onClick={() => openInventory("attention")}>
                  View all {alerts.length} alerts
                </button>
              ) : null}
            </>
          )}
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker"><span>Book</span><strong>Composition</strong></p>
              <h2>Inventory overview</h2>
              <p>{formatNumber(stats.supplierCount)} suppliers · {formatNumber(stats.inStock)} products in a healthy range</p>
            </div>
            <Boxes size={18} className="panel-icon" />
          </div>
          {products.length === 0 ? (
            <EmptyState title="No products yet" message="Add a product from Inventory to start tracking stock." action={<button type="button" className="btn btn-primary" onClick={() => onNavigate("inventory")}>Go to inventory</button>} />
          ) : (
            <>
              <div className="stack-bar" aria-hidden="true">
                {stats.inStock > 0 ? <span className="seg-in" style={{ flex: stats.inStock }} /> : null}
                {stats.lowStock > 0 ? <span className="seg-low" style={{ flex: stats.lowStock }} /> : null}
                {stats.outOfStock > 0 ? <span className="seg-out" style={{ flex: stats.outOfStock }} /> : null}
              </div>
              <ul className="legend">
                <li><i className="dot in" /> In stock <strong>{stats.inStock}</strong></li>
                <li><i className="dot low" /> Low stock <strong>{stats.lowStock}</strong></li>
                <li><i className="dot out" /> Out of stock <strong>{stats.outOfStock}</strong></li>
              </ul>
              <h3 className="subhead">Highest inventory value</h3>
              <ul className="rank-list">
                {topProducts.map((product) => (
                  <li key={product.id}>
                    <span>{product.name}</span>
                    <span>{formatNumber(product.quantity)} units</span>
                    <strong>{formatMoney(product.inventoryValue, settings.currency)}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker"><span>Sectors</span><strong>Exposure</strong></p>
              <h2>Product category breakdown</h2>
              <p>Share of inventory value.</p>
            </div>
          </div>
          {categorySummaries.length === 0 ? (
            <EmptyState title="No categories yet" message="Create a category before adding products." />
          ) : (
            <ul className="bar-list">
              {categorySummaries.map((category) => (
                <li key={category.id}>
                  <div className="bar-label">
                    <span>{category.name}</span>
                    <strong>{formatMoney(category.value, settings.currency)}</strong>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${category.share === 0 ? 0 : Math.max(category.share, 2)}%` }} />
                  </div>
                  <p className="bar-meta">{category.productCount} products · {formatNumber(category.units)} units · {formatShare(category.share)}</p>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </div>
  )
}
