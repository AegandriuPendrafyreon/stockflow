import { useEffect, useState } from "react"
import { LogOut, RotateCcw, Trash2 } from "lucide-react"
import ConfirmDialog from "../components/ConfirmDialog.jsx"
import Field from "../components/Field.jsx"
import Notice from "../components/Notice.jsx"
import TeamPanel from "../components/TeamPanel.jsx"
import { useAuth } from "../hooks/useAuth.jsx"
import { useInventory } from "../hooks/useInventory.jsx"
import { CURRENCIES } from "../utils/inventory.js"
import { roleLabel } from "../utils/roles.js"

export default function Settings() {
  const {
    settings,
    products,
    desk,
    role,
    canManageWorkspaceSettings,
    canDangerousOwnerActions,
    updateSettings,
    resetData,
  } = useInventory()
  const { session, signOut, updatePassword, deleteAccount } = useAuth()
  const [draft, setDraft] = useState(settings)
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState("")
  const [confirming, setConfirming] = useState(false)
  const [confirmingCurrency, setConfirmingCurrency] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [passwordErrors, setPasswordErrors] = useState({})
  const [changingPassword, setChangingPassword] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)

  useEffect(() => {
    setDraft(settings)
  }, [settings])

  function change(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }))
  }

  async function save(event, force = false) {
    event?.preventDefault()
    if (!canManageWorkspaceSettings) {
      setErrors({ form: "Only owners and admins can change workspace settings." })
      return
    }
    if (!force && draft.currency !== settings.currency && products.length > 0) {
      setConfirmingCurrency(true)
      return
    }
    setSaving(true)
    const result = await updateSettings(draft)
    setSaving(false)
    setConfirmingCurrency(false)
    if (!result.ok) {
      setErrors(result.errors)
      setNotice("")
      return
    }
    setErrors({})
    setNotice(session ? "Settings saved to your account." : "Settings saved in this browser.")
  }

  async function changePassword(event) {
    event.preventDefault()
    const next = {}
    if (password.length < 8) next.password = "Use at least 8 characters."
    if (password !== confirmPassword) next.confirmPassword = "Those passwords do not match."
    setPasswordErrors(next)
    if (Object.keys(next).length) return
    setChangingPassword(true)
    const result = await updatePassword(password)
    setChangingPassword(false)
    if (!result.ok) {
      setPasswordErrors({ form: result.error })
      return
    }
    setPassword("")
    setConfirmPassword("")
    setPasswordErrors({})
    setNotice("Password updated.")
  }

  async function removeAccount() {
    setDeletingAccount(true)
    const result = await deleteAccount()
    setDeletingAccount(false)
    if (!result.ok) {
      setConfirmingDelete(false)
      setNotice(result.error)
    }
  }

  async function restore() {
    setRestoring(true)
    const result = await resetData()
    setRestoring(false)
    setConfirming(false)
    setNotice(result.ok ? "Demo catalog loaded." : result.error)
  }

  return (
    <div className="page settings-grid">
      <Notice onDismiss={() => setNotice("")}>{notice}</Notice>
      {errors.form ? <p className="form-error">{errors.form}</p> : null}
      {session ? (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Account</h2>
              <p>
                Signed in as {session.user.email}.
                {" "}Role on this desk: {roleLabel(role)}.
                {desk?.isOwner ? " This is your desk." : " You are on a shared desk."}
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={signOut}>
            <LogOut size={16} /> Sign out
          </button>
        </section>
      ) : null}
      {session ? <TeamPanel onNotice={setNotice} /> : null}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Workspace</h2>
            <p>
              {canManageWorkspaceSettings
                ? "These details appear in the sidebar and on money amounts."
                : "View-only and count roles cannot change workspace settings."}
            </p>
          </div>
        </div>
        <form onSubmit={save} noValidate className="settings-form">
          <Field id="business-name" label="Business name" error={errors.businessName}>
            <input
              id="business-name"
              value={draft.businessName}
              maxLength={60}
              disabled={!canManageWorkspaceSettings}
              onChange={(event) => change("businessName", event.target.value)}
            />
          </Field>
          <Field id="currency" label="Currency" error={errors.currency} hint="Changing currency relabels prices. It does not convert them.">
            <select
              id="currency"
              value={draft.currency}
              disabled={!canManageWorkspaceSettings}
              onChange={(event) => change("currency", event.target.value)}
            >
              {CURRENCIES.map((currency) => (
                <option key={currency.code} value={currency.code}>{currency.label}</option>
              ))}
            </select>
          </Field>
          <label className="auth-check">
            <input
              type="checkbox"
              checked={draft.lowStockDigest !== false}
              disabled={!canManageWorkspaceSettings}
              onChange={(event) => change("lowStockDigest", event.target.checked)}
            />
            <span>Show a low-stock digest once a day when anything is at or below minimum.</span>
          </label>
          {canManageWorkspaceSettings ? (
            <div className="modal-actions left">
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save settings"}</button>
            </div>
          ) : null}
        </form>
      </section>
      {session ? (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Password</h2>
              <p>Choose a new password for {session.user.email}.</p>
            </div>
          </div>
          <form onSubmit={changePassword} noValidate className="settings-form">
            {passwordErrors.form ? <p className="form-error">{passwordErrors.form}</p> : null}
            <Field id="settings-password" label="New password" error={passwordErrors.password}>
              <input id="settings-password" type="password" value={password} autoComplete="new-password" onChange={(event) => setPassword(event.target.value)} />
            </Field>
            <Field id="settings-password-confirm" label="Confirm password" error={passwordErrors.confirmPassword}>
              <input id="settings-password-confirm" type="password" value={confirmPassword} autoComplete="new-password" onChange={(event) => setConfirmPassword(event.target.value)} />
            </Field>
            <div className="modal-actions left">
              <button type="submit" className="btn btn-primary" disabled={changingPassword}>{changingPassword ? "Saving..." : "Update password"}</button>
            </div>
          </form>
        </section>
      ) : null}
      {canDangerousOwnerActions ? (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Demo catalog</h2>
              <p>Loads the Northwind sample and replaces your products, categories, and movements. Your business name stays as it is.</p>
            </div>
          </div>
          <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
            <RotateCcw size={16} /> Load demo catalog
          </button>
        </section>
      ) : null}
      {session && canDangerousOwnerActions ? (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Delete account</h2>
              <p>Removes the sign-in and every product, category, and movement stored with it.</p>
            </div>
          </div>
          <button type="button" className="btn btn-danger" onClick={() => setConfirmingDelete(true)}>
            <Trash2 size={16} /> Delete account
          </button>
        </section>
      ) : null}
      {confirming ? (
        <ConfirmDialog
          title="Load demo catalog?"
          message="This replaces your products, categories, and movements with the Northwind sample. Your business name stays as it is."
          confirmLabel="Load demo catalog"
          busy={restoring}
          onConfirm={restore}
          onClose={() => setConfirming(false)}
        />
      ) : null}
      {confirmingCurrency ? (
        <ConfirmDialog
          title="Change currency label?"
          message={`Prices will be shown in ${draft.currency}. The numbers stay the same.`}
          confirmLabel="Change currency"
          tone="primary"
          busy={saving}
          onConfirm={() => save(null, true)}
          onClose={() => setConfirmingCurrency(false)}
        />
      ) : null}
      {confirmingDelete ? (
        <ConfirmDialog
          title="Delete this account?"
          message="This permanently removes the sign-in and all inventory stored with it."
          confirmLabel="Delete account"
          busy={deletingAccount}
          onConfirm={removeAccount}
          onClose={() => setConfirmingDelete(false)}
        />
      ) : null}
    </div>
  )
}
