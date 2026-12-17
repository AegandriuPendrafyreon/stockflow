import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react"
import LoadingScreen from "../components/LoadingScreen.jsx"
import { tablesEnabled } from "../lib/supabase.js"
import { createSampleState } from "../data/sampleData.js"
import { parseProductCsv } from "../utils/csv.js"
import { todayInputValue } from "../utils/format.js"
import { loadLocalState, saveLocalState } from "../utils/storage.js"
import { OPENING_STOCK_REASON } from "../utils/productWrite.js"
import {
  createCategory,
  createMovement,
  createProduct,
  importProducts as importProductRows,
  loadWorkspace,
  removeCategory,
  removeProduct,
  restoreSampleCatalog,
  saveCategory,
  saveProduct,
  saveSettings,
  switchDesk,
} from "../lib/inventoryApi.js"
import {
  canDangerousOwnerActions,
  canManageTeam,
  canManageWorkspaceSettings,
  canWriteCatalog,
  canWriteMovements,
} from "../utils/roles.js"
import {
  buildAlerts,
  buildCategorySummaries,
  buildProducts,
  buildStats,
  validateCategory,
  validateMovement,
  validateProduct,
  validateSettings,
} from "../utils/inventory.js"

const InventoryContext = createContext(null)

const EMPTY = {
  products: [],
  categories: [],
  movements: [],
  settings: { businessName: "", currency: "USD", setupComplete: false, lowStockDigest: true },
  desk: { ownerId: "", role: "owner", isOwner: true },
}

function withSetupFlag(value, current, requested) {
  return {
    ...value,
    setupComplete: requested === true ? true : current.setupComplete === true,
    lowStockDigest: value.lowStockDigest !== false,
  }
}

export const DEFAULT_FILTERS = {
  search: "",
  categoryId: "all",
  location: "all",
  status: "all",
}

function LocalInventoryProvider({ children }) {
  const [data, setData] = useState(() => loadLocalState())
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [warning, setWarning] = useState("")
  const dataRef = useRef(data)
  dataRef.current = data

  const products = useMemo(() => buildProducts(data.products, data.categories), [data.products, data.categories])
  const categories = useMemo(
    () => [...data.categories].sort((a, b) => a.name.localeCompare(b.name)),
    [data.categories],
  )
  const movements = useMemo(
    () => [...data.movements].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || "")),
    [data.movements],
  )
  const stats = useMemo(() => buildStats(products), [products])
  const alerts = useMemo(() => buildAlerts(products), [products])
  const categorySummaries = useMemo(() => buildCategorySummaries(categories, products), [categories, products])

  function commit(next) {
    dataRef.current = next
    setData(next)
    setWarning(saveLocalState(next))
  }

  function updateFilters(patch) {
    setFilters((current) => ({ ...current, ...patch }))
  }

  async function addProduct(draft) {
    const validation = validateProduct(draft, dataRef.current.products)
    if (!validation.value) return { ok: false, errors: validation.errors }
    if (!dataRef.current.categories.some((category) => category.id === validation.value.categoryId)) {
      return { ok: false, errors: { categoryId: "That category no longer exists. Choose another." } }
    }
    const id = crypto.randomUUID()
    const product = { id, ...validation.value }
    const movements = [...dataRef.current.movements]
    if (validation.value.quantity > 0) {
      movements.push({
        id: crypto.randomUUID(),
        productId: id,
        productName: product.name,
        sku: product.sku,
        type: "addition",
        kind: "receipt",
        quantity: validation.value.quantity,
        reason: OPENING_STOCK_REASON,
        date: todayInputValue(),
        createdAt: new Date().toISOString(),
      })
    }
    commit({
      ...dataRef.current,
      products: [...dataRef.current.products, product],
      movements,
    })
    return { ok: true }
  }

  async function updateProduct(id, draft) {
    const validation = validateProduct(draft, dataRef.current.products, id)
    if (!validation.value) return { ok: false, errors: validation.errors }
    if (!dataRef.current.products.some((product) => product.id === id)) {
      return { ok: false, errors: { form: "That product no longer exists." } }
    }
    if (!dataRef.current.categories.some((category) => category.id === validation.value.categoryId)) {
      return { ok: false, errors: { categoryId: "That category no longer exists. Choose another." } }
    }
    commit({
      ...dataRef.current,
      products: dataRef.current.products.map((product) => (
        product.id === id ? { ...product, ...validation.value, quantity: product.quantity } : product
      )),
    })
    return { ok: true }
  }

  async function deleteProduct(id) {
    commit({
      ...dataRef.current,
      products: dataRef.current.products.filter((product) => product.id !== id),
    })
    return { ok: true }
  }

  async function recordMovement(draft) {
    const validation = validateMovement(draft, dataRef.current.products)
    if (!validation.value) return { ok: false, errors: validation.errors }
    const { product, type, kind, quantity, date, reason, nextQuantity } = validation.value
    commit({
      ...dataRef.current,
      products: dataRef.current.products.map((item) => (item.id === product.id ? { ...item, quantity: nextQuantity } : item)),
      movements: [
        ...dataRef.current.movements,
        {
          id: crypto.randomUUID(),
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          type,
          kind,
          quantity,
          reason,
          date,
          createdAt: new Date().toISOString(),
        },
      ],
    })
    return { ok: true, productName: product.name, type, kind, quantity, nextQuantity }
  }

  async function addCategory(draft) {
    const validation = validateCategory(draft, dataRef.current.categories)
    if (!validation.value) return { ok: false, errors: validation.errors }
    commit({
      ...dataRef.current,
      categories: [...dataRef.current.categories, { id: crypto.randomUUID(), ...validation.value }],
    })
    return { ok: true }
  }

  async function updateCategory(id, draft) {
    const validation = validateCategory(draft, dataRef.current.categories, id)
    if (!validation.value) return { ok: false, errors: validation.errors }
    if (!dataRef.current.categories.some((category) => category.id === id)) {
      return { ok: false, errors: { form: "That category no longer exists." } }
    }
    commit({
      ...dataRef.current,
      categories: dataRef.current.categories.map((category) => (category.id === id ? { ...category, ...validation.value } : category)),
    })
    return { ok: true }
  }

  async function deleteCategory(id) {
    if (dataRef.current.products.some((product) => product.categoryId === id)) {
      return { ok: false, error: "This category still has products. Move or delete those products first." }
    }
    commit({
      ...dataRef.current,
      categories: dataRef.current.categories.filter((category) => category.id !== id),
    })
    return { ok: true }
  }

  async function updateSettings(draft) {
    const validation = validateSettings(draft)
    if (!validation.value) return { ok: false, errors: validation.errors }
    commit({ ...dataRef.current, settings: withSetupFlag(validation.value, dataRef.current.settings, draft.setupComplete) })
    return { ok: true }
  }

  async function importProducts(text) {
    const parsed = parseProductCsv(text)
    if (parsed.error) return { ok: false, error: parsed.error }
    const errors = []
    let imported = 0
    for (const row of parsed.rows) {
      let category = dataRef.current.categories.find((item) => item.name.toLowerCase() === String(row.category).trim().toLowerCase())
      if (!category) {
        const added = await addCategory({ name: row.category, description: "" })
        if (!added.ok) {
          errors.push({ line: row.line, message: added.errors?.name || added.errors?.form || "Enter a category." })
          continue
        }
        category = dataRef.current.categories.find((item) => item.name.toLowerCase() === String(row.category).trim().toLowerCase())
      }
      const saved = await addProduct({
        name: row.name,
        sku: row.sku,
        categoryId: category?.id,
        quantity: row.quantity,
        unitCost: row.unitCost,
        unitPrice: row.unitPrice,
        supplier: row.supplier,
        minStock: row.minStock,
        location: row.location,
        description: row.description,
      })
      if (!saved.ok) {
        errors.push({ line: row.line, message: Object.values(saved.errors || {})[0] || "Check this row." })
        continue
      }
      imported += 1
    }
    return { ok: true, imported, errors }
  }

  async function resetData() {
    const sample = createSampleState()
    commit({ ...sample, settings: dataRef.current.settings })
    setFilters(DEFAULT_FILTERS)
    setWarning("")
    return { ok: true }
  }

  const desk = data.desk || EMPTY.desk
  const value = {
    products,
    categories,
    movements,
    settings: data.settings,
    desk,
    role: desk.role || "owner",
    canWriteCatalog: canWriteCatalog(desk.role || "owner"),
    canWriteMovements: canWriteMovements(desk.role || "owner"),
    canManageTeam: canManageTeam(desk.role || "owner"),
    canManageWorkspaceSettings: canManageWorkspaceSettings(desk.role || "owner"),
    canDangerousOwnerActions: canDangerousOwnerActions(desk.role || "owner"),
    stats,
    alerts,
    categorySummaries,
    filters,
    warning,
    updateFilters,
    addProduct,
    updateProduct,
    deleteProduct,
    recordMovement,
    addCategory,
    updateCategory,
    deleteCategory,
    updateSettings,
    importProducts,
    resetData,
    switchDesk: async () => ({ ok: true }),
  }

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>
}

function RemoteInventoryProvider({ children }) {
  const [data, setData] = useState(EMPTY)
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState("")
  const [warning, setWarning] = useState("")
  const dataRef = useRef(data)
  dataRef.current = data

  useEffect(() => {
    let active = true
    loadWorkspace().then((result) => {
      if (!active) return
      if (result.ok) {
        dataRef.current = result.data
        setData(result.data)
        if (result.inviteNotice) setWarning(result.inviteNotice)
      } else {
        setLoadError(result.error)
      }
      setReady(true)
    })
    return () => {
      active = false
    }
  }, [])

  const products = useMemo(() => buildProducts(data.products, data.categories), [data.products, data.categories])
  const categories = useMemo(
    () => [...data.categories].sort((a, b) => a.name.localeCompare(b.name)),
    [data.categories],
  )
  const movements = useMemo(
    () => [...data.movements].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || "")),
    [data.movements],
  )
  const stats = useMemo(() => buildStats(products), [products])
  const alerts = useMemo(() => buildAlerts(products), [products])
  const categorySummaries = useMemo(() => buildCategorySummaries(categories, products), [categories, products])

  function commit(next) {
    dataRef.current = next
    setData(next)
  }

  async function refresh() {
    const result = await loadWorkspace()
    if (!result.ok) {
      setWarning(result.error)
      return result
    }
    commit(result.data)
    setWarning("")
    return result
  }

  function updateFilters(patch) {
    setFilters((current) => ({ ...current, ...patch }))
  }

  async function addProduct(draft) {
    const validation = validateProduct(draft, dataRef.current.products)
    if (!validation.value) return { ok: false, errors: validation.errors }
    if (!dataRef.current.categories.some((category) => category.id === validation.value.categoryId)) {
      return { ok: false, errors: { categoryId: "That category no longer exists. Choose another." } }
    }
    const saved = await createProduct(validation.value)
    if (!saved.ok) return { ok: false, errors: { form: saved.error } }
    const refreshed = await refresh()
    return refreshed.ok ? { ok: true } : { ok: false, errors: { form: refreshed.error } }
  }

  async function updateProduct(id, draft) {
    const validation = validateProduct(draft, dataRef.current.products, id)
    if (!validation.value) return { ok: false, errors: validation.errors }
    if (!dataRef.current.products.some((product) => product.id === id)) {
      return { ok: false, errors: { form: "That product no longer exists." } }
    }
    if (!dataRef.current.categories.some((category) => category.id === validation.value.categoryId)) {
      return { ok: false, errors: { categoryId: "That category no longer exists. Choose another." } }
    }
    const saved = await saveProduct(id, validation.value)
    if (!saved.ok) return { ok: false, errors: { form: saved.error } }
    const refreshed = await refresh()
    return refreshed.ok ? { ok: true } : { ok: false, errors: { form: refreshed.error } }
  }

  async function deleteProduct(id) {
    const removed = await removeProduct(id)
    if (!removed.ok) return removed
    return refresh()
  }

  async function recordMovement(draft) {
    const validation = validateMovement(draft, dataRef.current.products)
    if (!validation.value) return { ok: false, errors: validation.errors }
    const saved = await createMovement(validation.value)
    if (!saved.ok) return { ok: false, errors: { form: saved.error } }
    const refreshed = await refresh()
    if (!refreshed.ok) return { ok: false, errors: { form: refreshed.error } }
    return saved
  }

  async function addCategory(draft) {
    const validation = validateCategory(draft, dataRef.current.categories)
    if (!validation.value) return { ok: false, errors: validation.errors }
    const saved = await createCategory(validation.value)
    if (!saved.ok) return { ok: false, errors: { form: saved.error } }
    const refreshed = await refresh()
    return refreshed.ok ? { ok: true } : { ok: false, errors: { form: refreshed.error } }
  }

  async function updateCategory(id, draft) {
    const validation = validateCategory(draft, dataRef.current.categories, id)
    if (!validation.value) return { ok: false, errors: validation.errors }
    if (!dataRef.current.categories.some((category) => category.id === id)) {
      return { ok: false, errors: { form: "That category no longer exists." } }
    }
    const saved = await saveCategory(id, validation.value)
    if (!saved.ok) return { ok: false, errors: { form: saved.error } }
    const refreshed = await refresh()
    return refreshed.ok ? { ok: true } : { ok: false, errors: { form: refreshed.error } }
  }

  async function deleteCategory(id) {
    if (dataRef.current.products.some((product) => product.categoryId === id)) {
      return { ok: false, error: "This category still has products. Move or delete those products first." }
    }
    const removed = await removeCategory(id)
    if (!removed.ok) return removed
    return refresh()
  }

  async function updateSettings(draft) {
    const validation = validateSettings(draft)
    if (!validation.value) return { ok: false, errors: validation.errors }
    const saved = await saveSettings(withSetupFlag(validation.value, dataRef.current.settings, draft.setupComplete))
    if (!saved.ok) return { ok: false, errors: { form: saved.error } }
    const refreshed = await refresh()
    return refreshed.ok ? { ok: true } : { ok: false, errors: { form: refreshed.error } }
  }

  async function importProducts(text) {
    const parsed = parseProductCsv(text)
    if (parsed.error) return { ok: false, error: parsed.error }
    const result = await importProductRows(parsed.rows)
    if (!result.ok) return result
    const refreshed = await refresh()
    if (!refreshed.ok) return { ok: false, error: refreshed.error }
    return result
  }

  async function resetData() {
    const restored = await restoreSampleCatalog()
    if (!restored.ok) return restored
    commit(restored.data)
    setFilters(DEFAULT_FILTERS)
    setWarning("")
    return { ok: true }
  }

  if (!ready) {
    return <LoadingScreen title="Loading your inventory" message="Fetching products from your account." />
  }

  if (loadError) {
    return (
      <LoadingScreen title="Could not load inventory" message={loadError}>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button>
      </LoadingScreen>
    )
  }

  const desk = data.desk || EMPTY.desk
  const role = desk.role || "owner"

  async function changeDesk(ownerId, nextRole = "owner") {
    const result = await switchDesk(ownerId, nextRole)
    if (!result.ok) return result
    commit(result.data)
    setFilters(DEFAULT_FILTERS)
    setWarning("")
    return { ok: true }
  }

  const value = {
    products,
    categories,
    movements,
    settings: data.settings,
    desk,
    role,
    canWriteCatalog: canWriteCatalog(role),
    canWriteMovements: canWriteMovements(role),
    canManageTeam: canManageTeam(role),
    canManageWorkspaceSettings: canManageWorkspaceSettings(role),
    canDangerousOwnerActions: canDangerousOwnerActions(role),
    stats,
    alerts,
    categorySummaries,
    filters,
    warning,
    updateFilters,
    addProduct,
    updateProduct,
    deleteProduct,
    recordMovement,
    addCategory,
    updateCategory,
    deleteCategory,
    updateSettings,
    importProducts,
    resetData,
    switchDesk: changeDesk,
  }

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>
}

export function InventoryProvider({ children }) {
  if (!tablesEnabled) return <LocalInventoryProvider>{children}</LocalInventoryProvider>
  return <RemoteInventoryProvider>{children}</RemoteInventoryProvider>
}

export function useInventory() {
  const value = useContext(InventoryContext)
  if (!value) throw new Error("useInventory must be used inside InventoryProvider")
  return value
}
