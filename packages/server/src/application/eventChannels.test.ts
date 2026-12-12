import type { PGliteInterface } from "@vxv/database/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventRole } from "../domain/eventRoles.ts";
import type { GuildEvent } from "../domain/events.ts";
import type { Member } from "../domain/members.ts";
import { eventRepository } from "../infrastructure/postgres/events.ts";
import { createUnitOfWork } from "../infrastructure/postgres/unitOfWork.ts";
import type { SqlClient } from "../infrastructure/sql.ts";
import { createMember, createRaidWithLoot, TEST_GUILD_ID, testEventChannels } from "../test/fixtures.ts";
import { createFakeDiscord, createTestDatabase, FAKE_BOT_ID, FAKE_CATEGORY_ID, type FakeDiscord } from "../testing.ts";
import type { EventAnnouncer } from "./discordPorts.ts";
import { createEventChannels } from "./eventChannels.ts";
import { createRaidAnnouncements } from "./raidAnnouncements.ts";
import { createRaidLogs } from "./raidLogs.ts";

const RAIDERS: EventRole = { id: "raiders", name: "Raideurs" };
/** Thursday 10 December, 21:00 in Paris. */
const STARTS_AT = new Date("2026-12-10T20:00:00Z");

describe("event channels", () => {
  let database: PGliteInterface;
  let sql: SqlClient;
  let discord: FakeDiscord;
  let officer: Member;
  let now: Date;
  /** The events as their sign-up messages showed them, last first. */
  let shown: GuildEvent[];

  const unitOfWork = () => createUnitOfWork(sql);
  const channels = () =>
    createEventChannels({ unitOfWork: unitOfWork(), channels: testEventChannels, clock: () => now });
  const announcer: EventAnnouncer = {
    publish: async ({ event }) => {
      shown.unshift(event);
      return "message";
    },
    update: async (_, { event }) => {
      shown.unshift(event);
      return true;
    },
    remind: async () => {},
    remindSoftReserves: async () => {},
    withdraw: async () => {},
    recap: async () => {},
  };
  const announcements = () =>
    createRaidAnnouncements({ unitOfWork: unitOfWork(), announcer, channels: channels(), clock: () => now });
  const raidLogs = () =>
    createRaidLogs({ unitOfWork: unitOfWork(), announcer, channels: channels(), clock: () => now });

  function planNight(role: EventRole | undefined, withChannel = true): Promise<string> {
    return eventRepository(sql).create(
      {
        kind: "raid",
        title: undefined,
        startsAt: STARTS_AT,
        opensAt: new Date(0),
        raidIds: ["onyxia"],
        softReservesPerPlayer: 1,
        role,
        withChannel,
      },
      officer.id,
    );
  }

  const channelOf = async (eventId: string) => (await eventRepository(sql).findById(eventId))?.channel;

  beforeEach(async () => {
    ({ database, sql } = await createTestDatabase());
    discord = createFakeDiscord();
    vi.stubGlobal("fetch", discord.fetch);
    now = new Date("2026-12-08T12:00:00Z");
    shown = [];
    officer = await createMember(sql, "officer", "Officier");
    await createRaidWithLoot(sql);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await database.close();
  });

  it("opens the channel with the sign-up message, next to the raid channel, seen only by the role", async () => {
    const eventId = await planNight(RAIDERS);
    await announcements().announce(eventId);
    await announcements().announce(eventId);

    expect(discord.channels()).toEqual([
      {
        id: expect.any(String),
        name: "raid-10-12",
        parentId: FAKE_CATEGORY_ID,
        permissionOverwrites: [
          { id: TEST_GUILD_ID, type: 0, deny: "1024" },
          { id: RAIDERS.id, type: 0, allow: "1024" },
          { id: FAKE_BOT_ID, type: 1, allow: "1040" },
        ],
      },
    ]);
    const id = discord.channels()[0]?.id ?? "";
    expect(await channelOf(eventId)).toEqual({ status: "open", id });
    expect(shown.map((event) => event.channel)).toEqual([
      { status: "open", id },
      { status: "open", id },
    ]);
  });

  it("keeps the category's permissions for an event open to everybody, and opens no channel unasked", async () => {
    await announcements().announce(await planNight(undefined));
    await announcements().announce(await planNight(RAIDERS, false));
    expect(discord.channels().map((channel) => channel.permissionOverwrites)).toEqual([undefined]);
    expect(shown[0]?.channel).toBeUndefined();
  });

  it("publishes the message when Discord refuses the channel, and opens it at the next 5 minutes' run", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const eventId = await planNight(RAIDERS);
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    await announcements().announce(eventId);
    expect(shown.map((event) => event.channel)).toEqual([{ status: "wanted" }]);

    vi.stubGlobal("fetch", discord.fetch);
    expect(await announcements().publishOpened()).toBe(1);
    expect(discord.channels()).toHaveLength(1);
    expect(await channelOf(eventId)).toEqual({ status: "open", id: discord.channels()[0]?.id });
    expect(await announcements().publishOpened()).toBe(0);
  });

  it("closes the channel when a log says an officer ended the raid in game, for good", async () => {
    const eventId = await planNight(RAIDERS);
    await announcements().announce(eventId);
    now = new Date("2026-12-10T23:00:00Z");
    const log = (...end: string[]) =>
      ["VXV-LOG-3", `R;${eventId};1796936400;1796940720`, "K;2;1796940600", ...end].join("\n");

    await raidLogs().receiveFromCompanion(officer, log());
    expect(discord.channels()).toHaveLength(1);
    await raidLogs().receiveFromCompanion(officer, log("F;1796943600"));
    expect(discord.channels()).toEqual([]);
    expect(await channelOf(eventId)).toEqual({ status: "closed" });

    await announcements().announce(eventId);
    expect(discord.channels()).toEqual([]);
  });

  it("closes each morning the channels of the raids over, even one deleted on Discord or never opened", async () => {
    const opened = await planNight(RAIDERS);
    await announcements().announce(opened);
    const deletedOnDiscord = await planNight(RAIDERS);
    await announcements().announce(deletedOnDiscord);
    await testEventChannels.close(discord.channels()[1]?.id ?? "");
    const neverOpened = await planNight(RAIDERS);

    now = new Date("2026-12-11T01:00:00Z");
    expect(await channels().closeEnded()).toBe(0);
    now = new Date("2026-12-11T07:00:00Z");
    expect(await channels().closeEnded()).toBe(3);
    expect(await channels().closeEnded()).toBe(0);
    expect(discord.channels()).toEqual([]);
    for (const eventId of [opened, deletedOnDiscord, neverOpened]) {
      expect(await channelOf(eventId)).toEqual({ status: "closed" });
    }
  });

  it("deletes the channel of an event an officer deleted", async () => {
    const eventId = await planNight(RAIDERS);
    await announcements().announce(eventId);
    const event = await eventRepository(sql).findById(eventId);
    if (event === undefined) {
      throw new Error("event not found");
    }
    await announcements().withdrawQuietly(event);
    expect(discord.channels()).toEqual([]);
  });
});
