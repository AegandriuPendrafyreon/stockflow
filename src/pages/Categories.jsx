import { useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import CategoryForm from "../components/CategoryForm.jsx"
import ConfirmDialog from "../components/ConfirmDialog.jsx"
import EmptyState from "../components/EmptyState.jsx"
import Notice from "../components/Notice.jsx"
import { useInventory } from "../hooks/useInventory.jsx"
import { formatMoney, formatNumber } from "../utils/format.js"

export default function Categories() {
  const { categorySummaries, addCategory, updateCategory, deleteCategory, settings, canWriteCatalog } = useInventory()
  const [editor, setEditor] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [notice, setNotice] = useState("")
  const [deleting, setDeleting] = useState(false)

  async function saveCategory(draft) {
    const result = editor?.category ? await updateCategory(editor.category.id, draft) : await addCategory(draft)
    if (!result.ok) return result
    setNotice(editor?.category ? `${draft.name.trim()} was updated.` : `${draft.name.trim()} was added.`)
    setEditor(null)
    return result
  }

  function requestDelete(category) {
    if (category.productCount > 0) {
      const noun = category.productCount === 1 ? "product" : "products"
      setNotice(`${category.name} still has ${category.productCount} ${noun}. Move or delete those products first.`)
      return
    }
    setNotice("")
    setPendingDelete(category)
  }

  async function confirmDelete() {
    setDeleting(true)
    const name = pendingDelete.name
    const result = await deleteCategory(pendingDelete.id)
    setNotice(result.ok ? `${name} was deleted.` : result.error)
    setPendingDelete(null)
    setDeleting(false)
  }

  return (
    <div className="page">
      <Notice onDismiss={() => setNotice("")}>{notice}</Notice>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Categories</h2>
            <p>Products keep their category even if you rename it.</p>
          </div>
          {canWriteCatalog ? (
            <button type="button" className="btn btn-primary" onClick={() => setEditor({ category: null })}>
              <Plus size={16} /> Add category
            </button>
          ) : null}
        </div>
        {categorySummaries.length === 0 ? (
          <EmptyState
            title="No categories yet"
            message={canWriteCatalog ? "Add a category such as Electronics or Office Supplies." : "This desk has no categories yet."}
            action={canWriteCatalog ? <button type="button" className="btn btn-primary" onClick={() => setEditor({ category: null })}>Add category</button> : null}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table stack">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Products</th>
                  <th>Units</th>
                  <th>Inventory value</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categorySummaries.map((category) => (
                  <tr key={category.id}>
                    <td data-label="Category">
                      <div className="product-cell">
                        <strong>{category.name}</strong>
                        {category.description ? <span>{category.description}</span> : null}
                      </div>
                    </td>
                    <td data-label="Products">{formatNumber(category.productCount)}</td>
                    <td data-label="Units">{formatNumber(category.units)}</td>
                    <td data-label="Inventory value">{formatMoney(category.value, settings.currency)}</td>
                    <td data-label="Actions">
                      {canWriteCatalog ? (
                        <div className="row-actions">
                          <button type="button" className="icon-button" aria-label={`Edit ${category.name}`} onClick={() => setEditor({ category })}>
                            <Pencil size={15} />
                          </button>
                          <button type="button" className="icon-button danger" aria-label={`Delete ${category.name}`} onClick={() => requestDelete(category)}>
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
      {editor ? (
        <CategoryForm
          key={editor.category?.id ?? "new"}
          category={editor.category}
          onSubmit={saveCategory}
          onClose={() => setEditor(null)}
        />
      ) : null}
      {pendingDelete ? (
        <ConfirmDialog
          title="Delete category?"
          message={`Delete ${pendingDelete.name}? This cannot be undone.`}
          confirmLabel="Delete category"
          busy={deleting}
          onConfirm={confirmDelete}
          onClose={() => setPendingDelete(null)}
        />
      ) : null}
    </div>
  )
}
