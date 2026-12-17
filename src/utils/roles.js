export const TEAM_ROLES = [
  { id: "view", label: "View", hint: "Read the desk only." },
  { id: "count", label: "Count", hint: "Record receipts and issues." },
  { id: "admin", label: "Admin", hint: "Manage catalog, settings, and invites." },
]

export function roleLabel(role) {
  if (role === "owner") return "Owner"
  return TEAM_ROLES.find((item) => item.id === role)?.label || role || "View"
}

export function canReadDesk(role) {
  return ["owner", "admin", "count", "view"].includes(role)
}

export function canWriteMovements(role) {
  return ["owner", "admin", "count"].includes(role)
}

export function canWriteCatalog(role) {
  return ["owner", "admin"].includes(role)
}

export function canManageTeam(role) {
  return ["owner", "admin"].includes(role)
}

export function canManageWorkspaceSettings(role) {
  return ["owner", "admin"].includes(role)
}

export function canDangerousOwnerActions(role) {
  return role === "owner"
}

const DESK_KEY = "stockflow.deskOwner"

export function getPreferredDeskOwner() {
  try {
    return localStorage.getItem(DESK_KEY) || ""
  } catch {
    return ""
  }
}

export function setPreferredDeskOwner(ownerId) {
  try {
    if (ownerId) localStorage.setItem(DESK_KEY, ownerId)
    else localStorage.removeItem(DESK_KEY)
  } catch {
    /* ignore */
  }
}

export function readInviteToken() {
  const hash = window.location.hash.replace(/^#/, "")
  if (hash.startsWith("invite=")) return decodeURIComponent(hash.slice(7))
  const params = new URLSearchParams(hash.includes("=") && !hash.includes("/") ? hash : "")
  return params.get("invite") || ""
}

export function clearInviteFromUrl() {
  const hash = window.location.hash.replace(/^#/, "")
  if (hash.startsWith("invite=") || new URLSearchParams(hash).has("invite")) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#dashboard`)
  }
}

export function inviteUrl(token) {
  return `${window.location.origin}/#invite=${encodeURIComponent(token)}`
}
