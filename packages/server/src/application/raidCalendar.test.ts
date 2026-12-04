import type { PGliteInterface } from "@vxv/database/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wallClockToInstant } from "../domain/dateTime.ts";
import type { NewRaidEvent } from "../domain/events.ts";
import type { Member } from "../domain/members.ts";
import { SERIES_WEEKS_AHEAD } from "../domain/raidSeries.ts";
import { createFakeDiscord, type FakeDiscord } from "../infrastructure/discord/fakeDiscord.ts";
import { characterRepository } from "../infrastructure/postgres/characters.ts";
import { createUnitOfWork } from "../infrastructure/postgres/unitOfWork.ts";
import type { SqlClient } from "../infrastructure/sql.ts";
import { createGuildCharacters, createMember, createRaids, TEST_GUILD_ID, testGuild } from "../test/fixtures.ts";
import { createTestDatabase } from "../testing.ts";
import { ForbiddenError, ValidationError } from "./errors.ts";
import { createEvents } from "./events.ts";
import { createJournal } from "./journal.ts";
import { createRaidCalendar } from "./raidCalendar.ts";
import { createSignups } from "./signups.ts";
import { createSoftReserves } from "./softReserves.ts";

const paris = (wallClock: string) => wallClockToInstant(wallClock);

describe("raid calendar", () => {
  let database: PGliteInterface;
  let sql: SqlClient;
  let discord: FakeDiscord;
  let raiders: string;
  let officer: Member;
  let now: Date;
  const clock = () => now;
  const calendar = () => createRaidCalendar({ unitOfWork: createUnitOfWork(sql), clock, guild: testGuild });

  /** Every Wednesday at 21:00 from 9 December, for the raiders (the owner's example). */
  const wednesdays = (overrides: Partial<NewRaidEvent> = {}): NewRaidEvent => ({
    startsAt: paris("2026-12-09T21:00"),
    raidIds: ["onyxia"],
    softReservesPerPlayer: 2,
    roleId: raiders,
    ...overrides,
  });

  const nights = async (viewer: Member = officer) => calendar().listNights(viewer);

  beforeEach(async () => {
    ({ database, sql } = await createTestDatabase());
    discord = createFakeDiscord();
    vi.stubGlobal("fetch", discord.fetch);
    raiders = discord.addRole("Raideur R1");
    now = paris("2026-12-01T18:00");
    officer = await createMember(sql, "officer", "Officier");
    await createRaids(sql, { onyxia: "Onyxia" });
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await database.close();
  });

  it("plans a night every week ahead, the first open at once, each other the day after the previous at 9:00", async () => {
    await calendar().createSeries(officer, wednesdays(), "Raid du mercredi");

    const planned = await nights();
    expect(planned.length).toBe(SERIES_WEEKS_AHEAD - 1);
    expect(planned.slice(0, 2).map(({ event, open }) => [event.startsAt, event.opensAt, open])).toEqual([
      [paris("2026-12-09T21:00"), now, true],
      [paris("2026-12-16T21:00"), paris("2026-12-10T09:00"), false],
    ]);
    expect(planned[1]?.event).toMatchObject({
      raids: [{ id: "onyxia", name: "Onyxia" }],
      softReservesPerPlayer: 2,
      role: { id: raiders, name: "Raideur R1" },
    });
    expect(
      (await createEvents({ unitOfWork: createUnitOfWork(sql), clock, guild: testGuild }).listUpcoming("raid")).length,
    ).toBe(1);
    expect(await calendar().listSeries()).toEqual([
      expect.objectContaining({ firstStartsAt: paris("2026-12-09T21:00") }),
    ]);
    expect(await createJournal({ unitOfWork: createUnitOfWork(sql) }).listRecent()).toEqual([
      expect.objectContaining({
        action: "raidSeries.create",
        reason: "Raid du mercredi",
        after: {
          firstStartsAt: paris("2026-12-09T21:00").toISOString(),
          raids: ["Onyxia"],
          softReservesPerPlayer: 2,
          audience: "Réservé à Raideur R1",
        },
      }),
    ]);
  });

  it("refuses a series like a raid night, and to a member", async () => {
    await expect(
      calendar().createSeries(officer, wednesdays({ startsAt: paris("2026-11-25T21:00") }), "Trop tard"),
    ).rejects.toThrow(ValidationError);
    const member = await createMember(sql, "member", "Membre");
    await expect(calendar().createSeries(member, wednesdays(), "Pas officier")).rejects.toThrow(ForbiddenError);
  });

  it("plans the next weeks as time goes, never again a night an officer deleted", async () => {
    await calendar().createSeries(officer, wednesdays({ roleId: TEST_GUILD_ID }), "Raid du mercredi");
    expect(await calendar().planDue()).toBe(0);
    const [, second] = await nights();
    if (second === undefined) {
      throw new Error("second night missing");
    }
    await createEvents({ unitOfWork: createUnitOfWork(sql), clock, guild: testGuild }).deleteEvent(
      officer,
      second.event.id,
      "Vacances",
    );

    now = paris("2026-12-08T18:00");
    expect(await calendar().planDue()).toBe(1);
    const starts = (await nights()).map(({ event }) => event.startsAt);
    expect(starts).not.toContainEqual(paris("2026-12-16T21:00"));
    expect(starts.at(-1)).toEqual(paris("2027-01-27T21:00"));
  });

  it("stops a series: the nights not opened yet leave the calendar, the open one stays", async () => {
    await calendar().createSeries(officer, wednesdays({ roleId: TEST_GUILD_ID }), "Raid du mercredi");
    const [series] = await calendar().listSeries();
    if (series === undefined) {
      throw new Error("series missing");
    }
    await calendar().stopSeries(officer, series.id, "Fin de saison");

    expect((await nights()).map(({ event }) => event.startsAt)).toEqual([paris("2026-12-09T21:00")]);
    expect(await calendar().listSeries()).toEqual([]);
    now = paris("2026-12-20T18:00");
    expect(await calendar().planDue()).toBe(0);
    await expect(calendar().stopSeries(officer, series.id, "Encore")).rejects.toThrow(ValidationError);
    const [stop] = await createJournal({ unitOfWork: createUnitOfWork(sql) }).listRecent();
    expect(stop).toMatchObject({ action: "raidSeries.stop", after: { removedNights: SERIES_WEEKS_AHEAD - 2 } });
  });

  it("opens only the next raid night of each Discord role, the following one the day after it", async () => {
    const events = () => createEvents({ unitOfWork: createUnitOfWork(sql), clock, guild: testGuild });
    const raid = (startsAt: string, roleId = raiders) => ({ ...wednesdays(), startsAt: paris(startsAt), roleId });
    const openingOf = async (eventId: string) => (await events().getEvent(eventId))?.opensAt;
    const nightOf = async (startsAt: string) =>
      (await nights()).find((night) => night.event.startsAt.getTime() === paris(startsAt).getTime())?.event;

    const monday = await events().createEvent(officer, raid("2026-12-07T21:00"), "Raid du lundi");
    await calendar().createSeries(officer, wednesdays(), "Raid du mercredi");
    expect(await openingOf(monday)).toEqual(now);
    expect((await nightOf("2026-12-09T21:00"))?.opensAt).toEqual(paris("2026-12-08T09:00"));
    expect((await nightOf("2026-12-16T21:00"))?.opensAt).toEqual(paris("2026-12-10T09:00"));

    const saturday = await events().createEvent(officer, raid("2026-12-12T21:00"), "Raid du samedi");
    expect(await openingOf(saturday)).toEqual(paris("2026-12-10T09:00"));
    expect((await nightOf("2026-12-16T21:00"))?.opensAt).toEqual(paris("2026-12-13T09:00"));
    const everyone = await events().createEvent(officer, raid("2026-12-11T21:00", TEST_GUILD_ID), "Raid de tous");
    expect(await openingOf(everyone)).toEqual(now);

    const wednesday = await nightOf("2026-12-09T21:00");
    await events().deleteEvent(officer, wednesday?.id ?? "", "Annulé");
    expect(await openingOf(saturday)).toEqual(paris("2026-12-08T09:00"));
  });

  it("lets the role's holders say whether they come to a night not opened yet, then sign up once it opens", async () => {
    await calendar().createSeries(officer, wednesdays(), "Raid du mercredi");
    const [first, second] = (await nights()).map(({ event }) => event.id);
    if (first === undefined || second === undefined) {
      throw new Error("nights missing");
    }
    const me = await createMember(sql, "member", "Moi");
    const [deja] = await createGuildCharacters(sql, "Ðéjà Vu");
    if (deja === undefined) {
      throw new Error("character missing");
    }
    await characterRepository(sql).link(deja.id, me.id);
    await characterRepository(sql).setMain(me.id, deja.id);

    await expect(calendar().setAvailability(me, second, true)).rejects.toThrow("réservé au rôle Discord");
    for (const raider of [me, officer]) {
      discord.handle("PUT", `/guilds/guild/members/${raider.discordId}/roles/${raiders}`, undefined);
    }
    await calendar().setAvailability(me, second, true);
    await calendar().setAvailability(officer, second, false);
    await expect(calendar().setAvailability(me, first, false)).rejects.toThrow("Ce raid est ouvert");

    const [, secondNight] = await nights(me);
    expect(secondNight).toMatchObject({
      mine: true,
      coming: [{ memberName: "Ðéjà Vu", memberClass: "ROGUE" }],
      away: [{ memberName: "Officier", memberClass: undefined }],
    });

    const choice = { characterId: deja.id, role: "dps", spec: "Feu", status: "present" };
    const signups = createSignups({ unitOfWork: createUnitOfWork(sql), clock, guild: testGuild });
    await expect(signups.signUp(me, second, choice)).rejects.toThrow("ouvrent le 10/12/2026 09:00");
    const softReserves = createSoftReserves({ unitOfWork: createUnitOfWork(sql), clock });
    await expect(softReserves.setMine(me, second, [])).rejects.toThrow("ouvrent le 10/12/2026 09:00");

    now = paris("2026-12-10T09:00");
    await signups.signUp(me, second, choice);
    expect((await signups.findMine(me, second))?.status).toBe("present");
  });
});
