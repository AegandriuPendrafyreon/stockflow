import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  TEAM_ROLES,
  canDangerousOwnerActions,
  canManageTeam,
  canManageWorkspaceSettings,
  canReadDesk,
  canWriteCatalog,
  canWriteMovements,
  roleLabel,
} from "./roles.js"

describe("roles", () => {
  it("lists the three invite roles", () => {
    assert.deepEqual(TEAM_ROLES.map((item) => item.id), ["view", "count", "admin"])
  })

  it("labels owner and invite roles", () => {
    assert.equal(roleLabel("owner"), "Owner")
    assert.equal(roleLabel("admin"), "Admin")
    assert.equal(roleLabel("count"), "Count")
    assert.equal(roleLabel("view"), "View")
  })

  it("gates capabilities by role", () => {
    assert.equal(canReadDesk("view"), true)
    assert.equal(canWriteMovements("view"), false)
    assert.equal(canWriteMovements("count"), true)
    assert.equal(canWriteCatalog("count"), false)
    assert.equal(canWriteCatalog("admin"), true)
    assert.equal(canManageTeam("admin"), true)
    assert.equal(canManageTeam("count"), false)
    assert.equal(canManageWorkspaceSettings("owner"), true)
    assert.equal(canDangerousOwnerActions("admin"), false)
    assert.equal(canDangerousOwnerActions("owner"), true)
  })
})
