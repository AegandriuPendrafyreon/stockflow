import { createSampleState } from "../data/sampleData.js"
import { todayInputValue } from "../utils/format.js"
import { validateCategory, validateProduct } from "../utils/inventory.js"
import { OPENING_STOCK_REASON, productInsertRow, productUpdateRow } from "../utils/productWrite.js"
import { clearInviteFromUrl, getPreferredDeskOwner, readInviteToken, setPreferredDeskOwner } from "../utils/roles.js"
import { acceptInvite, listMyMemberships } from "./teamApi.js"
import { supabase } from "./supabase.js"

let deskContext = { ownerId: "", role: "owner" }

export function getDeskContext() {
  return deskContext
}

function friendlyError(error) {
  const message = error?.message || "Something went wrong. Try again."
  if (error?.code === "23505" || /duplicate key/i.test(message)) {
    if (/sku/i.test(message)) return "Another product already uses this SKU."
    if (/name/i.test(message)) return "A category with this name already exists."
    return "That value is already used."
  }
  if (/row-level security/i.test(message) || /does not exist/i.test(message) || /schema cache/i.test(message)) {
    return "Supabase could not find the StockFlow tables. Run supabase/schema.sql in the SQL Editor, then refresh."
  }
  return message
}

function failure(error) {
  return { ok: false, error: friendlyError(error) }
}

function toCategory(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? "",
  }
}

function toProduct(row) {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    categoryId: row.category_id,
    quantity: row.quantity,
    unitCost: Number(row.unit_cost ?? row.unit_price),
    unitPrice: Number(row.unit_price),
    supplier: row.supplier,
    minStock: row.min_stock,
    location: row.location ?? "",
    description: row.description ?? "",
  }
}

function toMovement(row) {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    sku: row.sku,
    type: row.type,
    kind: row.kind || (row.type === "removal" ? "sale" : "receipt"),
    quantity: row.quantity,
    reason: row.reason,
    date: row.movement_date,
    createdAt: row.created_at,
  }
}

function toSettings(row) {
  return {
    businessName: row?.business_name || "My business",
    currency: row?.currency || "USD",
    setupComplete: row?.setup_complete === true,
    lowStockDigest: row?.low_stock_digest !== false,
  }
}

async function currentUser() {
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session?.user) return null
  return data.session.user
}

async function ensureProfile() {
  const user = await currentUser()
  if (!user) return { ok: false, error: "Sign in again." }
  const name = String(user.user_metadata?.business_name || "").trim().slice(0, 60)
  const { error } = await supabase.from("profiles").insert({
    user_id: user.id,
    business_name: name || "My business",
    currency: "USD",
    setup_complete: false,
  })
  if (error && error.code !== "23505") return failure(error)
  return { ok: true }
}

async function resolveDesk(user) {
  let inviteNotice = ""
  const token = readInviteToken()
  if (token) {
    const accepted = await acceptInvite(token)
    clearInviteFromUrl()
    if (accepted.ok) {
      setPreferredDeskOwner(accepted.ownerId)
      deskContext = { ownerId: accepted.ownerId, role: accepted.role || "view" }
      return { ...deskContext, inviteNotice: "" }
    }
    inviteNotice = accepted.error || "Could not accept that invite."
  }

  const memberships = await listMyMemberships(user.id)
  const active = memberships.ok ? memberships.memberships : []
  const preferred = getPreferredDeskOwner()

  if (preferred && preferred !== user.id) {
    const chosen = active.find((item) => item.ownerId === preferred)
    if (chosen) {
      deskContext = { ownerId: chosen.ownerId, role: chosen.role }
      setPreferredDeskOwner(chosen.ownerId)
      return { ...deskContext, inviteNotice }
    }
  }

  deskContext = { ownerId: user.id, role: "owner" }
  setPreferredDeskOwner(user.id)
  return { ...deskContext, inviteNotice }
}

export async function loadWorkspace() {
  const user = await currentUser()
  if (!user) return { ok: false, error: "Sign in again." }

  const ownProfile = await supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle()
  if (ownProfile.error) return failure(ownProfile.error)
  if (!ownProfile.data) {
    const created = await ensureProfile()
    if (!created.ok) return created
  }

  const desk = await resolveDesk(user)

  const [categories, products, movements, settings] = await Promise.all([
    supabase.from("categories").select("*").eq("user_id", desk.ownerId),
    supabase.from("products").select("*").eq("user_id", desk.ownerId),
    supabase.from("movements").select("*").eq("user_id", desk.ownerId),
    supabase.from("profiles").select("*").eq("user_id", desk.ownerId).maybeSingle(),
  ])

  const firstError = categories.error || products.error || movements.error || settings.error
  if (firstError) return failure(firstError)
  if (!settings.data) return { ok: false, error: "Your account is missing its workspace. Refresh and try again." }

  return {
    ok: true,
    inviteNotice: desk.inviteNotice || "",
    data: {
      categories: categories.data.map(toCategory),
      products: products.data.map(toProduct),
      movements: movements.data.map(toMovement),
      settings: toSettings(settings.data),
      desk: { ownerId: desk.ownerId, role: desk.role, isOwner: desk.ownerId === user.id },
    },
  }
}

export async function createCategory(value) {
  const ownerId = deskContext.ownerId || (await currentUser())?.id
  const { data, error } = await supabase.from("categories").insert({
    user_id: ownerId,
    name: value.name,
    description: value.description,
  }).select("id, name, description").single()
  return error ? failure(error) : { ok: true, category: toCategory(data) }
}

export async function saveCategory(id, value) {
  const { error } = await supabase.from("categories").update({
    name: value.name,
    description: value.description,
  }).eq("id", id)
  return error ? failure(error) : { ok: true }
}

export async function removeCategory(id) {
  const { error } = await supabase.from("categories").delete().eq("id", id)
  if (error?.code === "23503") {
    return { ok: false, error: "This category still has products. Move or delete those products first." }
  }
  return error ? failure(error) : { ok: true }
}

async function writeProduct(mode, payload, id) {
  const row = mode === "insert"
    ? { ...payload, user_id: payload.user_id || deskContext.ownerId }
    : payload
  const query = mode === "insert"
    ? supabase.from("products").insert(row).select("id").single()
    : supabase.from("products").update(row).eq("id", id)
  let { data, error } = await query
  if (error && /unit_cost|location|schema cache|column/i.test(error.message || "")) {
    const clean = { ...row }
    if (/unit_cost/i.test(error.message || "")) delete clean.unit_cost
    if (/location/i.test(error.message || "")) delete clean.location
    const retry = mode === "insert"
      ? supabase.from("products").insert(clean).select("id").single()
      : supabase.from("products").update(clean).eq("id", id)
    ;({ data, error } = await retry)
  }
  return { data, error }
}

export async function createProduct(value) {
  const { data, error } = await writeProduct("insert", productInsertRow(value))
  if (error) return failure(error)
  if (value.quantity > 0) {
    const opened = await createMovement({
      product: { id: data.id },
      type: "addition",
      quantity: value.quantity,
      date: todayInputValue(),
      reason: OPENING_STOCK_REASON,
    })
    if (!opened.ok) return { ok: false, error: `The product was added with zero on hand. ${opened.error}` }
  }
  return { ok: true, id: data.id }
}

export async function saveProduct(id, value) {
  const { error } = await writeProduct("update", productUpdateRow(value), id)
  return error ? failure(error) : { ok: true }
}

export async function removeProduct(id) {
  const { error } = await supabase.from("products").delete().eq("id", id)
  return error ? failure(error) : { ok: true }
}

export async function createMovement(value) {
  const payload = {
    p_product_id: value.product.id,
    p_type: value.type,
    p_quantity: value.quantity,
    p_date: value.date,
    p_reason: value.reason,
    p_kind: value.kind || (value.type === "removal" ? "sale" : "receipt"),
  }
  let { data, error } = await supabase.rpc("record_stock_movement", payload)
  if (error && /p_kind|function|could not find|schema cache/i.test(error.message || "")) {
    ;({ data, error } = await supabase.rpc("record_stock_movement", {
      p_product_id: payload.p_product_id,
      p_type: payload.p_type,
      p_quantity: payload.p_quantity,
      p_date: payload.p_date,
      p_reason: payload.p_reason,
    }))
  }
  if (error) return failure(error)
  return {
    ok: true,
    productName: data.product_name,
    type: data.type,
    kind: data.kind || payload.p_kind,
    quantity: data.quantity,
    nextQuantity: data.next_quantity,
  }
}

export async function saveSettings(value) {
  const user = await currentUser()
  if (!user) return { ok: false, error: "Sign in again." }
  const ownerId = deskContext.ownerId || user.id
  const patch = {
    business_name: value.businessName,
    currency: value.currency,
  }
  if (value.setupComplete === true) patch.setup_complete = true
  if (typeof value.lowStockDigest === "boolean") patch.low_stock_digest = value.lowStockDigest
  let { error } = await supabase.from("profiles").update(patch).eq("user_id", ownerId)
  if (error && /low_stock_digest|schema cache|column/i.test(error.message || "")) {
    const { low_stock_digest: _digest, ...rest } = patch
    ;({ error } = await supabase.from("profiles").update(rest).eq("user_id", ownerId))
  }
  return error ? failure(error) : { ok: true }
}

export async function switchDesk(ownerId, role = "owner") {
  deskContext = { ownerId, role }
  setPreferredDeskOwner(ownerId)
  return loadWorkspace()
}

export async function importProducts(drafts) {
  const ownerId = deskContext.ownerId || (await currentUser())?.id
  const { data: categoryRows, error: categoryError } = await supabase.from("categories").select("*").eq("user_id", ownerId)
  if (categoryError) return failure(categoryError)
  const { data: productRows, error: productError } = await supabase.from("products").select("*").eq("user_id", ownerId)
  if (productError) return failure(productError)

  const categories = categoryRows.map(toCategory)
  const products = productRows.map(toProduct)
  const errors = []
  let imported = 0

  for (const draft of drafts) {
    const categoryName = String(draft.category ?? "").trim()
    let category = categories.find((item) => item.name.toLowerCase() === categoryName.toLowerCase())
    if (!category) {
      const categoryValidation = validateCategory({ name: categoryName, description: "" }, categories)
      if (!categoryValidation.value) {
        errors.push({ line: draft.line, message: categoryValidation.errors.name || "Enter a category." })
        continue
      }
      const created = await createCategory(categoryValidation.value)
      if (!created.ok) {
        errors.push({ line: draft.line, message: created.error })
        continue
      }
      category = created.category
      categories.push(category)
    }

    const validation = validateProduct({
      name: draft.name,
      sku: draft.sku,
      categoryId: category.id,
      quantity: draft.quantity,
      unitCost: draft.unitCost,
      unitPrice: draft.unitPrice,
      supplier: draft.supplier,
      minStock: draft.minStock,
      location: draft.location,
      description: draft.description,
    }, products)
    if (!validation.value) {
      errors.push({ line: draft.line, message: Object.values(validation.errors)[0] || "Check this row." })
      continue
    }

    const saved = await createProduct(validation.value)
    if (!saved.ok) {
      errors.push({ line: draft.line, message: saved.error })
      continue
    }
    products.push({ id: saved.id, ...validation.value })
    imported += 1
  }

  return { ok: true, imported, errors }
}

function demoPayload() {
  const sample = createSampleState()
  return {
    categories: sample.categories.map((category) => ({
      name: category.name,
      description: category.description,
    })),
    products: sample.products.map((product) => ({
      category_name: sample.categories.find((category) => category.id === product.categoryId)?.name ?? "",
      name: product.name,
      sku: product.sku,
      quantity: product.quantity,
      unit_cost: product.unitCost ?? product.unitPrice,
      unit_price: product.unitPrice,
      supplier: product.supplier,
      min_stock: product.minStock,
      location: product.location ?? "",
      description: product.description,
    })),
    movements: sample.movements.map((movement) => ({
      sku: movement.sku,
      product_name: movement.productName,
      type: movement.type,
      kind: movement.kind || (movement.type === "removal" ? "sale" : "receipt"),
      quantity: movement.quantity,
      reason: movement.reason,
      movement_date: movement.date,
      created_at: movement.createdAt,
    })),
  }
}

export async function restoreSampleCatalog() {
  const { error } = await supabase.rpc("load_demo_catalog", { p_payload: demoPayload() })
  if (error) return failure(error)
  return loadWorkspace()
}
