import { inviteUrl } from "../utils/roles.js"
import { supabase } from "./supabase.js"

function friendlyError(error) {
  return error?.message || "Something went wrong. Try again."
}

function failure(error) {
  return { ok: false, error: friendlyError(error) }
}

function toMember(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    memberId: row.member_id,
    email: row.email,
    role: row.role,
    status: row.status,
    inviteToken: row.invite_token,
    inviteLink: row.invite_token ? inviteUrl(row.invite_token) : "",
    createdAt: row.created_at,
    acceptedAt: row.accepted_at,
  }
}

export async function listTeamMembers(ownerId) {
  const { data, error } = await supabase
    .from("team_members")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: true })
  if (error) {
    if (/team_members|schema cache|does not exist/i.test(error.message || "")) {
      return { ok: true, members: [], unsupported: true }
    }
    return failure(error)
  }
  return { ok: true, members: data.map(toMember) }
}

export async function listMyMemberships(userId) {
  const { data, error } = await supabase
    .from("team_members")
    .select("*")
    .eq("member_id", userId)
    .eq("status", "active")
  if (error) {
    if (/team_members|schema cache|does not exist/i.test(error.message || "")) {
      return { ok: true, memberships: [], unsupported: true }
    }
    return failure(error)
  }
  return { ok: true, memberships: data.map(toMember) }
}

export async function createInvite(ownerId, email, role) {
  const { data, error } = await supabase.rpc("create_team_invite", {
    p_owner_id: ownerId,
    p_email: email,
    p_role: role,
  })
  if (error) {
    if (/create_team_invite|schema cache|does not exist/i.test(error.message || "")) {
      return { ok: false, error: "Team invites need the latest Supabase SQL migration. Run supabase/migrations/20261216_team_roles.sql." }
    }
    return failure(error)
  }
  return {
    ok: true,
    member: {
      id: data.id,
      ownerId,
      email: data.email,
      role: data.role,
      status: data.status,
      inviteToken: data.invite_token,
      inviteLink: inviteUrl(data.invite_token),
    },
  }
}

export async function acceptInvite(token) {
  const { data, error } = await supabase.rpc("accept_team_invite", { p_token: token })
  if (error) return failure(error)
  return { ok: true, ownerId: data.owner_id, role: data.role }
}

export async function updateMemberRole(memberId, role) {
  const { error } = await supabase.from("team_members").update({ role }).eq("id", memberId)
  return error ? failure(error) : { ok: true }
}

export async function removeMember(memberId) {
  const { error } = await supabase.from("team_members").delete().eq("id", memberId)
  return error ? failure(error) : { ok: true }
}
