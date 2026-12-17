import { ArrowLeftRight, BarChart3, ClipboardList, LayoutDashboard, LogOut, Package, Settings, Tags } from "lucide-react"
import { PAGES } from "../data/navigation.js"
import { useAuth } from "../hooks/useAuth.jsx"
import { useInventory } from "../hooks/useInventory.jsx"
import { roleLabel } from "../utils/roles.js"

const ICONS = {
  dashboard: LayoutDashboard,
  inventory: Package,
  reorder: ClipboardList,
  categories: Tags,
  movements: ArrowLeftRight,
  reports: BarChart3,
  settings: Settings,
}

export default function Sidebar({ page, open, onClose }) {
  const { settings, role, desk } = useInventory()
  const { session, signOut } = useAuth()

  return (
    <aside className={open ? "sidebar open" : "sidebar"}>
      <a className="brand" href="#dashboard" onClick={onClose}>
        <span className="brand-mark" aria-hidden="true">
          <Package size={18} />
        </span>
        <span className="brand-text">
          <strong>StockFlow</strong>
          <span>{settings.businessName}</span>
          {session ? (
            <span className="desk-role">
              {desk?.isOwner ? "Owner desk" : "Shared desk"} · {roleLabel(role)}
            </span>
          ) : null}
        </span>
      </a>
      <p className="nav-label">Menu</p>
      <nav aria-label="Primary">
        {PAGES.map((item) => {
          const Icon = ICONS[item.id]
          const active = page === item.id
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={active ? "nav-link active" : "nav-link"}
              aria-current={active ? "page" : undefined}
              onClick={onClose}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </a>
          )
        })}
      </nav>
      <div className="sidebar-footer">
        {session ? (
          <button
            type="button"
            className="sign-out"
            onClick={() => {
              onClose()
              signOut()
            }}
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        ) : null}
        <p className="sidebar-note">{session?.user?.email || "Saved in this browser"}</p>
      </div>
    </aside>
  )
}
