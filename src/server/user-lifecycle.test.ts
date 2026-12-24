import { afterEach, describe, expect, it, vi } from "vitest"

import {
  configureTestEnvironment,
  createTestDatabase,
  type TestDatabase,
} from "@/test/db"

vi.mock("@/lib/server/config.server", () => ({
  configManager: {
    get seerr() {
      return undefined
    },
    isConfigured: () => true,
  },
}))

vi.mock("@/server/jellyfin", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/jellyfin")>()

  return {
    ...original,
    getAllUsers: vi.fn<typeof original.getAllUsers>(),
    updateUserPolicy: vi.fn<typeof original.updateUserPolicy>(),
  }
})

let testDatabase: TestDatabase | null = null

async function loadModules() {
  testDatabase = await createTestDatabase()
  configureTestEnvironment(testDatabase)
  vi.resetModules()

  const lifecycle = await import("@/server/user-lifecycle")
  const jellyfin = await import("@/server/jellyfin")
  const database = await import("@/server/db")
  const schema = await import("@/server/db/schema")
  await database.ensureMigrated()

  return { lifecycle, jellyfin, database, schema }
}

function jellyfinUser(id: string, isDisabled = false) {
  return {
    id,
    name: `Name of ${id}`,
    isAdmin: false,
    isDisabled,
    lastActivityDate: null,
    avatarUrl: "",
  }
}

afterEach(async () => {
  await testDatabase?.cleanup()
  testDatabase = null
  vi.resetModules()
  vi.clearAllMocks()
})

describe("user lifecycle", () => {
  it("imports every unseen Jellyfin user with one audit event each", async () => {
    const { lifecycle, jellyfin, database, schema } = await loadModules()
    await database.db.insert(schema.users).values({ userId: "known" })
    // More than one insert chunk.
    const unseen = Array.from({ length: 501 }, (_, index) => `new-${index}`)
    vi.mocked(jellyfin.getAllUsers).mockResolvedValue(
      ["known", ...unseen].map((id) => jellyfinUser(id)),
    )

    await lifecycle.runUserStartupMaintenance()

    const users = await database.db.select().from(schema.users)
    expect(new Set(users.map((user) => user.userId))).toEqual(
      new Set(["known", ...unseen]),
    )
    const events = await database.db.select().from(schema.audit_events)
    expect(events).toHaveLength(unseen.length)
    expect(new Set(events.map((event) => event.target_id))).toEqual(
      new Set(unseen),
    )
    expect(new Set(events.map((event) => event.batch_id)).size).toBe(1)
    expect(events[0]).toMatchObject({
      action: "user.imported",
      target_label: `Name of ${events[0]?.target_id}`,
    })
  })

  it("revokes sessions of all expired users and disables only the enabled ones", async () => {
    const { lifecycle, jellyfin, database, schema } = await loadModules()
    const expired = new Date(Date.now() - 60_000)
    await database.db
      .insert(schema.users)
      .values([
        { userId: "disabled-1", expiresAt: expired },
        { userId: "disabled-2", expiresAt: expired },
        { userId: "enabled", expiresAt: expired },
        { userId: "current" },
      ])
    const userIds = ["disabled-1", "disabled-2", "enabled", "current"]
    await database.db.insert(schema.sessions).values(
      userIds.map((userId) => ({
        id: `session-${userId}`,
        userId,
        secretHash: "secret-hash",
        jellyfinAccessToken: "access-token",
        jellyfinDeviceId: "device-id",
        displayNameSnapshot: userId,
        expiresAt: new Date("2100-01-01T00:00:00.000Z"),
      })),
    )
    vi.mocked(jellyfin.getAllUsers).mockResolvedValue([
      jellyfinUser("disabled-1", true),
      jellyfinUser("disabled-2", true),
      jellyfinUser("enabled"),
      jellyfinUser("current"),
    ])

    await lifecycle.syncUsersWithJellyfin()

    const sessions = await database.db.select().from(schema.sessions)
    expect(
      sessions
        .filter((session) => session.revokedAt === null)
        .map((session) => session.userId),
    ).toEqual(["current"])
    expect(vi.mocked(jellyfin.updateUserPolicy).mock.calls).toEqual([
      ["enabled", { isDisabled: true }],
    ])
  })
})
