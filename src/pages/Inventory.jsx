import { useRef, useState } from "react"
import { Download, Pencil, Plus, ScanLine, Search, Trash2, Upload } from "lucide-react"
import BarcodeScanner from "../components/BarcodeScanner.jsx"
import ConfirmDialog from "../components/ConfirmDialog.jsx"
import EmptyState from "../components/EmptyState.jsx"
import Notice from "../components/Notice.jsx"
import ProductForm from "../components/ProductForm.jsx"
import StatusBadge from "../components/StatusBadge.jsx"
import { DEFAULT_FILTERS, useInventory } from "../hooks/useInventory.jsx"
import { downloadCsv, PRODUCT_COLUMNS } from "../utils/csv.js"
import { formatMoney, formatNumber } from "../utils/format.js"
import { matchesStatus } from "../utils/inventory.js"

export default function Inventory({ onNavigate }) {
  const {
    products,
    categories,
    filters,
    updateFilters,
    addProduct,
    updateProduct,
    deleteProduct,
    importProducts,
    settings,
    canWriteCatalog,
  } = useInventory()
  const fileInput = useRef(null)
  const [editor, setEditor] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [notice, setNotice] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [scanning, setScanning] = useState(false)

  const locations = [...new Set(products.map((product) => product.location).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  const visible = products.filter((product) => {
    const haystack = `${product.name} ${product.sku} ${product.supplier} ${product.categoryName} ${product.location || ""}`.toLowerCase()
    const matchesSearch = haystack.includes(filters.search.trim().toLowerCase())
    const matchesCategory = filters.categoryId === "all" || product.categoryId === filters.categoryId
    const matchesLocation = filters.location === "all"
      || (filters.location === "unset" ? !product.location : product.location === filters.location)
    return matchesSearch && matchesCategory && matchesLocation && matchesStatus(product, filters.status)
  })
  const filtersActive = filters.search !== "" || filters.categoryId !== "all" || filters.location !== "all" || filters.status !== "all"

  function openCreate() {
    if (!canWriteCatalog) {
      setNotice("Your role can view the catalog but not change it.")
      return
    }
    if (categories.length === 0) {
      setNotice("Create a category before adding a product.")
      return
    }
    setNotice("")
    setEditor({ product: null })
  }

  async function saveProduct(draft) {
    const result = editor?.product ? await updateProduct(editor.product.id, draft) : await addProduct(draft)
    if (!result.ok) return result
    setNotice(editor?.product ? `${draft.name.trim()} was updated.` : `${draft.name.trim()} was added.`)
    setEditor(null)
    return result
  }

  function exportProducts() {
    downloadCsv("stockflow-products.csv", [
      PRODUCT_COLUMNS,
      ...products.map((product) => [
        product.name,
        product.sku,
        product.categoryName,
        product.quantity,
        product.unitCost ?? product.unitPrice,
        product.unitPrice,
        product.supplier,
        product.minStock,
        product.location ?? "",
        product.description,
      ]),
    ])
  }

  async function onImport(event) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    const result = await importProducts(await file.text())
    if (!result.ok) {
      setNotice(result.error)
      return
    }
    const skipped = result.errors?.length
      ? ` ${result.errors.length} skipped. ${result.errors.slice(0, 3).map((item) => `Row ${item.line}: ${item.message}`).join(" ")}`
      : ""
    setNotice(`Imported ${result.imported} product${result.imported === 1 ? "" : "s"}.${skipped}`)
  }

  async function confirmDelete() {
    setDeleting(true)
    const name = pendingDelete.name
    const result = await deleteProduct(pendingDelete.id)
    setNotice(result.ok ? `${name} was deleted. Past movements stay in the history.` : result.error)
    setPendingDelete(null)
    setDeleting(false)
  }

  return (
    <div className="page">
      <Notice onDismiss={() => setNotice("")}>
        {notice ? (
          <>
            <span>{notice}</span>
            {categories.length === 0 ? (
              <button type="button" className="btn btn-secondary" onClick={() => onNavigate("categories")}>Go to categories</button>
            ) : null}
          </>
        ) : null}
      </Notice>

      <section className="panel blotter">
        <div className="panel-header blotter-head">
          <div>
            <p className="panel-kicker"><span>Blotter</span><strong>Catalog</strong></p>
            <h2>Inventory book</h2>
            <p>Search, filter, and manage every product on the desk.</p>
          </div>
        </div>
        <div className="toolbar">
          <div className="search-field">
            <Search size={16} aria-hidden="true" />
            <label className="sr-only" htmlFor="product-search">Search products</label>
            <input
              id="product-search"
              value={filters.search}
              placeholder="Search name, SKU, or supplier"
              onChange={(event) => updateFilters({ search: event.target.value })}
            />
            <button type="button" className="icon-button" aria-label="Scan barcode" onClick={() => setScanning(true)}>
              <ScanLine size={16} />
            </button>
          </div>
          <label className="filter">
            <span className="sr-only">Category</span>
            <select value={filters.categoryId} onChange={(event) => updateFilters({ categoryId: event.target.value })}>
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
          <label className="filter">
            <span className="sr-only">Location</span>
            <select value={filters.location || "all"} onChange={(event) => updateFilters({ location: event.target.value })}>
              <option value="all">All locations</option>
              <option value="unset">No location</option>
              {locations.map((location) => (
                <option key={location} value={location}>{location}</option>
              ))}
            </select>
          </label>
          <label className="filter">
            <span className="sr-only">Stock status</span>
            <select value={filters.status} onChange={(event) => updateFilters({ status: event.target.value })}>
              <option value="all">All statuses</option>
              <option value="in">In stock</option>
              <option value="low">Low stock</option>
              <option value="out">Out of stock</option>
              <option value="attention">Needs attention</option>
            </select>
          </label>
          {filtersActive ? (
            <button type="button" className="btn btn-secondary" onClick={() => updateFilters(DEFAULT_FILTERS)}>Clear filters</button>
          ) : null}
          {canWriteCatalog ? (
            <button type="button" className="btn btn-secondary" onClick={() => fileInput.current?.click()}>
              <Upload size={16} /> Import CSV
            </button>
          ) : null}
          <button type="button" className="btn btn-secondary" onClick={exportProducts} disabled={products.length === 0}>
            <Download size={16} /> Export CSV
          </button>
          <input ref={fileInput} type="file" accept=".csv,text/csv" hidden onChange={onImport} />
          {canWriteCatalog ? (
            <button type="button" className="btn btn-primary toolbar-end" onClick={openCreate}>
              <Plus size={16} /> Add product
            </button>
          ) : null}
        </div>
        <p className="result-count">Showing {formatNumber(visible.length)} of {formatNumber(products.length)} products</p>

        {visible.length === 0 ? (
          <EmptyState
            title={products.length === 0 ? "No products yet" : "No matching products"}
            message={
              products.length === 0
                ? (canWriteCatalog ? "Add your first product to start the catalog." : "This desk has no products yet.")
                : "Try a different search or clear the filters."
            }
            action={products.length === 0 && canWriteCatalog ? <button type="button" className="btn btn-primary" onClick={openCreate}>Add product</button> : null}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table stack">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Quantity</th>
                  <th>Cost</th>
                  <th>Sell</th>
                  <th>Supplier</th>
                  <th>Location</th>
                  <th>Stock status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((product) => (
                  <tr key={product.id}>
                    <td data-label="Product">
                      <div className="product-cell">
                        <strong>{product.name}</strong>
                        {product.description ? <span>{product.description}</span> : null}
                      </div>
                    </td>
                    <td data-label="SKU">{product.sku}</td>
                    <td data-label="Category">{product.categoryName}</td>
                    <td data-label="Quantity">{formatNumber(product.quantity)}</td>
                    <td data-label="Cost">{formatMoney(product.unitCost ?? product.unitPrice, settings.currency)}</td>
                    <td data-label="Sell">{formatMoney(product.unitPrice, settings.currency)}</td>
                    <td data-label="Supplier">{product.supplier}</td>
                    <td data-label="Location">{product.location || "—"}</td>
                    <td data-label="Stock status"><StatusBadge status={product.status} /></td>
                    <td data-label="Actions">
                      {canWriteCatalog ? (
                        <div className="row-actions">
                          <button type="button" className="icon-button" aria-label={`Edit ${product.name}`} onClick={() => setEditor({ product })}>
                            <Pencil size={15} />
                          </button>
                          <button type="button" className="icon-button danger" aria-label={`Delete ${product.name}`} onClick={() => setPendingDelete(product)}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ) : (
                        <span className="muted-copy">View</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {scanning ? (
        <BarcodeScanner
          title="Scan a product SKU"
          onClose={() => setScanning(false)}
          onDetect={(code) => {
            setScanning(false)
            updateFilters({ search: code })
          }}
        />
      ) : null}
      {editor ? (
        <ProductForm
          key={editor.product?.id ?? "new"}
          product={editor.product}
          categories={categories}
          onSubmit={saveProduct}
          onClose={() => setEditor(null)}
        />
      ) : null}
      {pendingDelete ? (
        <ConfirmDialog
          title="Delete product?"
          message={`Delete ${pendingDelete.name} (${formatNumber(pendingDelete.quantity)} on hand)? Past stock movements will stay in the history.`}
          confirmLabel="Delete product"
          busy={deleting}
          onConfirm={confirmDelete}
          onClose={() => setPendingDelete(null)}
        />
      ) : null}
    </div>
  )
}
