import { AlertTriangle, Boxes, CircleDollarSign, Download, Package } from "lucide-react"
import { downloadCsv } from "../utils/csv.js"
import EmptyState from "../components/EmptyState.jsx"
import StatCard from "../components/StatCard.jsx"
import StatusBadge from "../components/StatusBadge.jsx"
import { useInventory } from "../hooks/useInventory.jsx"
import { formatMoney, formatNumber, formatShare } from "../utils/format.js"
import { shortfall } from "../utils/inventory.js"

export default function Reports() {
  const { products, stats, alerts, categorySummaries, settings } = useInventory()
  const currency = settings.currency

  function exportValuation() {
    downloadCsv("stockflow-valuation.csv", [
      ["product", "sku", "category", "quantity", "unit_price", "inventory_value"],
      ...products.map((product) => [product.name, product.sku, product.categoryName, product.quantity, product.unitPrice, product.inventoryValue]),
    ])
  }

  function exportLowStock() {
    downloadCsv("stockflow-low-stock.csv", [
      ["product", "sku", "supplier", "on_hand", "minimum", "needed", "status"],
      ...alerts.map((product) => [product.name, product.sku, product.supplier, product.quantity, product.minStock, shortfall(product), product.status]),
    ])
  }

  return (
    <div className="page">
      <section className="stats-grid">
        <StatCard label="Total inventory value" value={formatMoney(stats.totalValue, currency)} hint="Quantity × unit price" icon={CircleDollarSign} tone="green" />
        <StatCard label="Units on hand" value={formatNumber(stats.totalUnits)} hint={`${formatNumber(stats.totalProducts)} products`} icon={Package} tone="blue" />
        <StatCard label="Low-stock products" value={formatNumber(stats.lowStock + stats.outOfStock)} hint={`${formatNumber(stats.outOfStock)} are completely out`} icon={AlertTriangle} tone="amber" />
        <StatCard label="Categories" value={formatNumber(categorySummaries.length)} hint="Distribution below" icon={Boxes} tone="blue" />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Category distribution</h2>
            <p>How inventory value is spread across categories.</p>
          </div>
        </div>
        {categorySummaries.length === 0 ? (
          <EmptyState title="No categories to chart" message="Add a category and a product to see the distribution." />
        ) : (
          <div className="table-wrap">
            <table className="data-table stack">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Products</th>
                  <th>Units</th>
                  <th>Inventory value</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {categorySummaries.map((category) => (
                  <tr key={category.id}>
                    <td data-label="Category">{category.name}</td>
                    <td data-label="Products">{formatNumber(category.productCount)}</td>
                    <td data-label="Units">{formatNumber(category.units)}</td>
                    <td data-label="Inventory value">{formatMoney(category.value, currency)}</td>
                    <td data-label="Share">
                      <div className="share-cell">
                        <div className="bar-track compact">
                          <div className="bar-fill" style={{ width: `${category.share === 0 ? 0 : Math.max(category.share, 2)}%` }} />
                        </div>
                        <span>{formatShare(category.share)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Product quantities</h2>
            <p>Current count and value for every product.</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={exportValuation} disabled={products.length === 0}>
            <Download size={16} /> Export CSV
          </button>
        </div>
        {products.length === 0 ? (
          <EmptyState title="No products to report" message="The quantity report fills in as soon as you add products." />
        ) : (
          <div className="table-wrap">
            <table className="data-table stack">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Quantity</th>
                  <th>Unit price</th>
                  <th>Inventory value</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td data-label="Product">{product.name}</td>
                    <td data-label="SKU">{product.sku}</td>
                    <td data-label="Category">{product.categoryName}</td>
                    <td data-label="Quantity">{formatNumber(product.quantity)}</td>
                    <td data-label="Unit price">{formatMoney(product.unitPrice, currency)}</td>
                    <td data-label="Inventory value">{formatMoney(product.inventoryValue, currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td data-label="Product">Total</td>
                  <td className="desktop-only" />
                  <td className="desktop-only" />
                  <td data-label="Quantity">{formatNumber(stats.totalUnits)}</td>
                  <td className="desktop-only" />
                  <td data-label="Inventory value">{formatMoney(stats.totalValue, currency)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Low-stock products</h2>
            <p>Products at or below their minimum, plus products that are out of stock.</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={exportLowStock} disabled={alerts.length === 0}>
            <Download size={16} /> Export CSV
          </button>
        </div>
        {alerts.length === 0 ? (
          <EmptyState title="No low-stock products" message="Every product is above its minimum stock level." />
        ) : (
          <div className="table-wrap">
            <table className="data-table stack">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Supplier</th>
                  <th>On hand</th>
                  <th>Minimum</th>
                  <th>Needed</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((product) => (
                  <tr key={product.id}>
                    <td data-label="Product">{product.name}</td>
                    <td data-label="SKU">{product.sku}</td>
                    <td data-label="Supplier">{product.supplier}</td>
                    <td data-label="On hand">{formatNumber(product.quantity)}</td>
                    <td data-label="Minimum">{formatNumber(product.minStock)}</td>
                    <td data-label="Needed">{formatNumber(shortfall(product))}</td>
                    <td data-label="Status"><StatusBadge status={product.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
