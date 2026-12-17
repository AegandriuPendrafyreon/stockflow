import { useEffect, useState } from "react"
import Layout from "./components/Layout.jsx"
import LoadingScreen from "./components/LoadingScreen.jsx"
import { PAGES } from "./data/navigation.js"
import { AuthProvider, useAuth } from "./hooks/useAuth.jsx"
import { InventoryProvider, useInventory } from "./hooks/useInventory.jsx"
import Auth from "./pages/Auth.jsx"
import Categories from "./pages/Categories.jsx"
import Dashboard from "./pages/Dashboard.jsx"
import Inventory from "./pages/Inventory.jsx"
import Onboarding from "./pages/Onboarding.jsx"
import Reorder from "./pages/Reorder.jsx"
import Reports from "./pages/Reports.jsx"
import ResetPassword from "./pages/ResetPassword.jsx"
import Settings from "./pages/Settings.jsx"
import Setup from "./pages/Setup.jsx"
import StockMovements from "./pages/StockMovements.jsx"

const PAGE_COMPONENTS = {
  dashboard: Dashboard,
  inventory: Inventory,
  reorder: Reorder,
  categories: Categories,
  movements: StockMovements,
  reports: Reports,
  settings: Settings,
}

function readPage() {
  const id = window.location.hash.replace("#", "")
  return PAGES.some((page) => page.id === id) ? id : "dashboard"
}

function Shell() {
  const [page, setPage] = useState(readPage)

  useEffect(() => {
    function syncPage() {
      setPage(readPage())
    }
    window.addEventListener("hashchange", syncPage)
    return () => window.removeEventListener("hashchange", syncPage)
  }, [])

  function navigate(nextPage) {
    const id = PAGES.some((item) => item.id === nextPage) ? nextPage : "dashboard"
    window.location.hash = id
    setPage(id)
  }

  const ActivePage = PAGE_COMPONENTS[page] ?? Dashboard

  return (
    <Layout page={page} onNavigate={navigate}>
      <ActivePage onNavigate={navigate} />
    </Layout>
  )
}

function Entry() {
  const { settings, products, categories, desk } = useInventory()
  if (
    desk?.isOwner !== false
    && settings.setupComplete !== true
    && products.length === 0
    && categories.length === 0
  ) {
    return <Onboarding />
  }
  return <Shell />
}

function Gate() {
  const { configured, loading, session, needsPasswordUpdate } = useAuth()
  if (!configured) return <Setup />
  if (loading) return <LoadingScreen title="Checking your account" message="Looking for a saved sign-in." />
  if (needsPasswordUpdate) return <ResetPassword />
  if (!session) return <Auth />
  return (
    <InventoryProvider>
      <Entry />
    </InventoryProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
