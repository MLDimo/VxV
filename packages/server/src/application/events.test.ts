import type { PGliteInterface } from "@vxv/database/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVENT_LISTED_AFTER_START_MS, type NewRaidEvent } from "../domain/events.ts";
import type { Member } from "../domain/members.ts";
import { createFakeDiscord, type FakeDiscord } from "../infrastructure/discord/fakeDiscord.ts";
import { createUnitOfWork } from "../infrastructure/postgres/unitOfWork.ts";
import type { SqlClient } from "../infrastructure/sql.ts";
import {
  createGuildCharacters,
  createMember,
  createRaids,
  recordAttendance,
  TEST_GUILD_ID,
  testGuild,
} from "../test/fixtures.ts";
import { createTestDatabase } from "../testing.ts";
import { ForbiddenError, ValidationError } from "./errors.ts";
import { createEvents } from "./events.ts";
import { createJournal } from "./journal.ts";
import { createSignups } from "./signups.ts";

const HOUR = 60 * 60 * 1000;

describe("events", () => {
  let database: PGliteInterface;
  let sql: SqlClient;
  let events: ReturnType<typeof createEvents>;
  let journal: ReturnType<typeof createJournal>;
  let officer: Member;
  let now: Date;
  let discord: FakeDiscord;
  let raiders: string;

  const event = (hoursFromNow: number, overrides: Partial<NewRaidEvent> = {}): NewRaidEvent => ({
    startsAt: new Date(now.getTime() + hoursFromNow * HOUR),
    raidIds: ["onyxia"],
    softReservesPerPlayer: 1,
    roleId: TEST_GUILD_ID,
    ...overrides,
  });

  beforeEach(async () => {
    ({ database, sql } = await createTestDatabase());
    discord = createFakeDiscord();
    vi.stubGlobal("fetch", discord.fetch);
    raiders = discord.addRole("Raideur R1");
    now = new Date("2026-12-01T12:00:00Z");
    const unitOfWork = createUnitOfWork(sql);
    events = createEvents({ unitOfWork, clock: () => now, guild: testGuild });
    journal = createJournal({ unitOfWork });
    officer = await createMember(sql, "officer", "Officier");
    await createRaids(sql, { onyxia: "Onyxia", "mont-hyjal": "Mont Hyjal" });
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await database.close();
  });

  it("lists the raids by name", async () => {
    expect(await events.listRaids()).toEqual([
      { id: "mont-hyjal", name: "Mont Hyjal" },
      { id: "onyxia", name: "Onyxia" },
    ]);
  });

  it("offers everybody and the server's roles, except those Discord and VXV give", async () => {
    discord.addRole("VXV", true);
    discord.addRole("Démoniste");
    expect(await events.listRoleChoices()).toEqual([
      { id: TEST_GUILD_ID, name: "Tout le monde", everyone: true },
      { id: raiders, name: "Raideur R1", everyone: false },
    ]);
  });

  it("creates an event on several raids, reserved to a role, and records it in the journal", async () => {
    const created = event(48, { raidIds: ["onyxia", "mont-hyjal"], softReservesPerPlayer: 2, roleId: raiders });
    const eventId = await events.createEvent(officer, created, "Raid de la semaine");
    expect(await events.getEvent(eventId)).toEqual({
      id: eventId,
      kind: "raid",
      startsAt: created.startsAt,
      opensAt: now,
      softReservesPerPlayer: 2,
      raids: [
        { id: "mont-hyjal", name: "Mont Hyjal" },
        { id: "onyxia", name: "Onyxia" },
      ],
      role: { id: raiders, name: "Raideur R1" },
    });
    expect(await journal.listRecent()).toEqual([
      expect.objectContaining({
        action: "event.create",
        entityId: eventId,
        reason: "Raid de la semaine",
        after: {
          startsAt: created.startsAt.toISOString(),
          raids: ["Mont Hyjal", "Onyxia"],
          softReservesPerPlayer: 2,
          audience: "Réservé à Raideur R1",
        },
      }),
    ]);
  });

  it("opens an event to everybody with @everyone", async () => {
    const eventId = await events.createEvent(officer, event(48), "Raid reroll");
    expect((await events.getEvent(eventId))?.role).toBeUndefined();
    expect(await journal.listRecent()).toEqual([
      expect.objectContaining({ after: expect.objectContaining({ audience: "Ouvert à tous" }) }),
    ]);
  });

  it("plans a PvP outing: its title, no raid nor soft reserve, its role, in the journal", async () => {
    const startsAt = new Date(now.getTime() + 48 * HOUR);
    const eventId = await events.createPvpEvent(
      officer,
      { title: " Raid sur Astranaar ", startsAt, roleId: raiders },
      "Sortie du jeudi",
    );
    expect(await events.getEvent(eventId)).toEqual({
      id: eventId,
      kind: "pvp",
      title: "Raid sur Astranaar",
      startsAt,
      opensAt: now,
      softReservesPerPlayer: 0,
      raids: [],
      role: { id: raiders, name: "Raideur R1" },
      discordMessageId: undefined,
    });
    expect((await events.listUpcoming("pvp")).map((listed) => listed.id)).toEqual([eventId]);
    expect(await events.listUpcoming("raid")).toEqual([]);
    expect(await journal.listRecent()).toEqual([
      expect.objectContaining({
        action: "event.create",
        after: {
          startsAt: startsAt.toISOString(),
          title: "Raid sur Astranaar",
          raids: [],
          softReservesPerPlayer: 0,
          audience: "Réservé à Raideur R1",
        },
      }),
    ]);
  });

  it("refuses a PvP outing to a member, and one without title", async () => {
    const member = await createMember(sql, "member");
    const outing = { title: "Sortie", startsAt: new Date(now.getTime() + HOUR), roleId: TEST_GUILD_ID };
    await expect(events.createPvpEvent(member, outing, "Motif")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(events.createPvpEvent(officer, { ...outing, title: "" }, "Motif")).rejects.toThrow(/Donnez un titre/);
    expect(await events.listUpcoming("pvp")).toEqual([]);
  });

  it("refuses an event reserved to a role not offered", async () => {
    const classRole = discord.addRole("Démoniste");
    await expect(events.createEvent(officer, event(48, { roleId: classRole }), "Motif")).rejects.toThrow(
      /qui peut s'inscrire/,
    );
    await expect(events.createEvent(officer, event(48, { roleId: "" }), "Motif")).rejects.toThrow(
      /qui peut s'inscrire/,
    );
    expect(await events.listUpcoming("raid")).toEqual([]);
  });

  it("refuses an event to a member and an invalid event to an officer", async () => {
    const member = await createMember(sql, "member");
    await expect(events.createEvent(member, event(48), "Motif")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(events.createEvent(officer, event(-1), "Motif")).rejects.toBeInstanceOf(ValidationError);
    await expect(events.createEvent(officer, event(48, { raidIds: ["naxxramas"] }), "Motif")).rejects.toThrow(
      /n'existe pas/,
    );
    expect(await events.listUpcoming("raid")).toEqual([]);
    expect(await journal.listRecent()).toEqual([]);
  });

  it("lists upcoming events soonest first, keeping those started a few hours ago", async () => {
    const later = await events.createEvent(officer, event(72), "Plus tard");
    const sooner = await events.createEvent(officer, event(24), "Bientôt");
    now = new Date(now.getTime() + 24 * HOUR + EVENT_LISTED_AFTER_START_MS - HOUR);
    expect((await events.listUpcoming("raid")).map((listed) => listed.id)).toEqual([sooner, later]);
    now = new Date(now.getTime() + 2 * HOUR);
    expect((await events.listUpcoming("raid")).map((listed) => listed.id)).toEqual([later]);
  });

  describe("deletion", () => {
    const signUpDeja = async (eventId: string) => {
      const me = await createMember(sql, "member", "Moi");
      const [deja] = await createGuildCharacters(sql, "Ðéjà Vu");
      await sql.query("update characters set member_id = $1 where id = $2", [me.id, deja.id]);
      const signups = createSignups({ unitOfWork: createUnitOfWork(sql), clock: () => now, guild: testGuild });
      await signups.signUp(me, eventId, { characterId: deja.id, role: "dps", spec: "Combat", status: "present" });
      return deja;
    };

    it("deletes an event with its sign-ups, and records it in the journal", async () => {
      const created = event(48);
      const eventId = await events.createEvent(officer, created, "Raid de la semaine");
      await signUpDeja(eventId);

      const deleted = await events.deleteEvent(officer, eventId, "Créé par erreur");
      expect(deleted.id).toBe(eventId);
      expect(await events.getEvent(eventId)).toBeUndefined();
      expect(await sql.query("select 1 from signups where event_id = $1", [eventId])).toEqual([]);
      expect((await journal.listRecent())[0]).toEqual(
        expect.objectContaining({
          action: "event.delete",
          entityId: eventId,
          reason: "Créé par erreur",
          before: {
            startsAt: created.startsAt.toISOString(),
            raids: ["Onyxia"],
            softReservesPerPlayer: 1,
            audience: "Ouvert à tous",
          },
          after: null,
        }),
      );
    });

    it("keeps an event with present players, and refuses a member or an unknown event", async () => {
      const eventId = await events.createEvent(officer, event(48), "Raid de la semaine");
      const member = await createMember(sql, "member", "Quelqu'un");
      await expect(events.deleteEvent(member, eventId, "Motif")).rejects.toBeInstanceOf(ForbiddenError);
      await expect(events.deleteEvent(officer, "00000000-0000-0000-0000-000000000000", "Motif")).rejects.toThrow(
        /n'existe plus/,
      );

      await recordAttendance(sql, eventId, (await signUpDeja(eventId)).id);
      await expect(events.deleteEvent(officer, eventId, "Motif")).rejects.toThrow(/ne peut plus être supprimé/);
      expect(await events.getEvent(eventId)).toBeDefined();
      expect((await journal.listRecent()).map((entry) => entry.action)).toEqual(["event.create"]);
    });
  });

  describe("opening before its turn", () => {
    const WEEK = 7 * 24;

    it("opens the night after the open one at once, records it in the journal, and keeps it open", async () => {
      await events.createEvent(officer, event(48), "Raid de la semaine");
      const nextId = await events.createEvent(officer, event(48 + WEEK), "Raid de la semaine suivante");
      expect((await events.getEvent(nextId))?.opensAt.getTime()).toBeGreaterThan(now.getTime());

      await events.openNow(officer, nextId, "Les deux raids ensemble");
      expect((await events.getEvent(nextId))?.opensAt).toEqual(now);
      expect((await events.listUpcoming("raid")).map((night) => night.id)).toContain(nextId);
      expect((await journal.listRecent())[0]).toEqual(
        expect.objectContaining({
          action: "event.open",
          entityId: nextId,
          reason: "Les deux raids ensemble",
          after: expect.objectContaining({ raids: ["Onyxia"] }) as unknown,
        }),
      );

      // A night planned later does not close it again.
      await events.createEvent(officer, event(48 + 2 * WEEK), "Raid dans deux semaines");
      expect((await events.getEvent(nextId))?.opensAt).toEqual(now);
    });

    it("refuses a night open already, a member and an unknown event", async () => {
      const openId = await events.createEvent(officer, event(48), "Raid de la semaine");
      const nextId = await events.createEvent(officer, event(48 + WEEK), "Raid de la semaine suivante");
      await expect(events.openNow(officer, openId, "Motif")).rejects.toThrow(/déjà ouverte/);
      const member = await createMember(sql, "member", "Quelqu'un");
      await expect(events.openNow(member, nextId, "Motif")).rejects.toBeInstanceOf(ForbiddenError);
      await expect(events.openNow(officer, "00000000-0000-0000-0000-000000000000", "Motif")).rejects.toThrow(
        /n'existe plus/,
      );
      expect((await journal.listRecent()).map((entry) => entry.action)).not.toContain("event.open");
    });
  });

  it("finds no event for an unknown or malformed id", async () => {
    expect(await events.getEvent("00000000-0000-0000-0000-000000000000")).toBeUndefined();
    expect(await events.getEvent("not-an-id")).toBeUndefined();
  });
});
