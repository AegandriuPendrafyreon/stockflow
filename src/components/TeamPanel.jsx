import { useEffect, useState } from "react"
import { Copy, Link2, Trash2, UserPlus } from "lucide-react"
import Field from "./Field.jsx"
import { useAuth } from "../hooks/useAuth.jsx"
import { useInventory } from "../hooks/useInventory.jsx"
import {
  createInvite,
  listMyMemberships,
  listTeamMembers,
  removeMember,
  updateMemberRole,
} from "../lib/teamApi.js"
import { TEAM_ROLES, roleLabel } from "../utils/roles.js"

export default function TeamPanel({ onNotice }) {
  const { session } = useAuth()
  const { desk, canManageTeam, switchDesk } = useInventory()
  const [members, setMembers] = useState([])
  const [memberships, setMemberships] = useState([])
  const [unsupported, setUnsupported] = useState(false)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState("count")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [lastLink, setLastLink] = useState("")

  async function refresh() {
    if (!session?.user?.id || !desk?.ownerId) {
      setLoading(false)
      return
    }
    setLoading(true)
    const [team, mine] = await Promise.all([
      listTeamMembers(desk.ownerId),
      listMyMemberships(session.user.id),
    ])
    if (team.ok) {
      setMembers(team.members)
      setUnsupported(Boolean(team.unsupported))
    } else {
      setError(team.error)
    }
    if (mine.ok) setMemberships(mine.memberships)
    setLoading(false)
  }

  useEffect(() => {
    refresh()
  }, [desk?.ownerId, session?.user?.id])

  async function invite(event) {
    event.preventDefault()
    setError("")
    setBusy(true)
    const result = await createInvite(desk.ownerId, email, role)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setEmail("")
    setLastLink(result.member.inviteLink)
    onNotice?.(`Invite ready for ${result.member.email}. Copy the link and send it to them.`)
    await refresh()
  }

  async function changeRole(memberId, nextRole) {
    setError("")
    const result = await updateMemberRole(memberId, nextRole)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onNotice?.("Role updated.")
    await refresh()
  }

  async function revoke(member) {
    setError("")
    const result = await removeMember(member.id)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onNotice?.(member.status === "pending" ? "Invite revoked." : "Teammate removed.")
    await refresh()
  }

  async function copyLink(link) {
    try {
      await navigator.clipboard.writeText(link)
      onNotice?.("Invite link copied.")
    } catch {
      setLastLink(link)
      onNotice?.("Copy failed. The link is shown below.")
    }
  }

  async function openDesk(ownerId, nextRole) {
    setError("")
    setBusy(true)
    const result = await switchDesk(ownerId, nextRole)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onNotice?.(ownerId === session.user.id ? "Switched to your desk." : "Switched desk.")
  }

  if (!session) return null

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Team</h2>
          <p>
            Invite staff to this desk as view, count, or admin.
            {desk?.isOwner ? " You own this desk." : ` You are ${roleLabel(desk?.role).toLowerCase()} here.`}
          </p>
        </div>
      </div>

      {memberships.length > 0 || !desk?.isOwner ? (
        <div className="team-desks">
          <p className="result-count">Desks you can open</p>
          <div className="row-actions wrap">
            <button
              type="button"
              className={desk?.isOwner ? "btn btn-primary" : "btn btn-secondary"}
              disabled={busy || desk?.isOwner}
              onClick={() => openDesk(session.user.id, "owner")}
            >
              My desk
            </button>
            {memberships.map((item) => (
              <button
                key={item.id}
                type="button"
                className={desk?.ownerId === item.ownerId ? "btn btn-primary" : "btn btn-secondary"}
                disabled={busy || desk?.ownerId === item.ownerId}
                onClick={() => openDesk(item.ownerId, item.role)}
              >
                Shared · {roleLabel(item.role)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {unsupported ? (
        <p className="form-error">Team invites need supabase/migrations/20261216_team_roles.sql run in Supabase.</p>
      ) : null}
      {error ? <p className="form-error">{error}</p> : null}

      {canManageTeam ? (
        <form onSubmit={invite} noValidate className="settings-form team-invite">
          <Field id="team-email" label="Teammate email">
            <input
              id="team-email"
              type="email"
              value={email}
              autoComplete="email"
              placeholder="name@business.com"
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Field id="team-role" label="Role" hint={TEAM_ROLES.find((item) => item.id === role)?.hint}>
            <select id="team-role" value={role} onChange={(event) => setRole(event.target.value)}>
              {TEAM_ROLES.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </Field>
          <div className="modal-actions left">
            <button type="submit" className="btn btn-primary" disabled={busy || loading}>
              <UserPlus size={16} /> {busy ? "Creating..." : "Create invite"}
            </button>
          </div>
        </form>
      ) : (
        <p className="muted-copy">Only owners and admins can invite teammates on this desk.</p>
      )}

      {lastLink ? (
        <div className="team-link">
          <p className="result-count">Latest invite link</p>
          <code>{lastLink}</code>
          <button type="button" className="btn btn-secondary" onClick={() => copyLink(lastLink)}>
            <Copy size={16} /> Copy link
          </button>
        </div>
      ) : null}

      {loading ? <p className="result-count">Loading team…</p> : null}
      {!loading && members.length === 0 && canManageTeam ? (
        <p className="result-count">No invites yet. Create a link and send it to a teammate.</p>
      ) : null}
      {!loading && members.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table stack">
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td data-label="Email">{member.email}</td>
                  <td data-label="Role">
                    {canManageTeam ? (
                      <select
                        aria-label={`Role for ${member.email}`}
                        value={member.role}
                        onChange={(event) => changeRole(member.id, event.target.value)}
                      >
                        {TEAM_ROLES.map((item) => (
                          <option key={item.id} value={item.id}>{item.label}</option>
                        ))}
                      </select>
                    ) : (
                      roleLabel(member.role)
                    )}
                  </td>
                  <td data-label="Status">{member.status === "active" ? "Active" : "Pending"}</td>
                  <td data-label="Actions">
                    <div className="row-actions">
                      {member.status === "pending" && member.inviteLink ? (
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Copy invite for ${member.email}`}
                          onClick={() => copyLink(member.inviteLink)}
                        >
                          <Link2 size={15} />
                        </button>
                      ) : null}
                      {canManageTeam || member.memberId === session.user.id ? (
                        <button
                          type="button"
                          className="icon-button danger"
                          aria-label={`Remove ${member.email}`}
                          onClick={() => revoke(member)}
                        >
                          <Trash2 size={15} />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  )
}
