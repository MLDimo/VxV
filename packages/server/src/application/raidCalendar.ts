import { eventAudience } from "../domain/eventRoles.ts";
import { EVENT_LISTED_AFTER_START_MS, isEventOpen, newEventRefusal, type NewRaidEvent } from "../domain/events.ts";
import type { RaidSeriesRecord } from "../domain/journal.ts";
import type { Member } from "../domain/members.ts";
import { calendarNights, NIGHT_ALREADY_OPEN, type CalendarNight } from "../domain/raidCalendar.ts";
import { nightsToPlan, type RaidSeries } from "../domain/raidSeries.ts";
import type { GuildGateway } from "./discordPorts.ts";
import { ValidationError } from "./errors.ts";
import { checkEventRole, chooseEventRole } from "./eventRoles.ts";
import { checkOfficerAction } from "./officerActions.ts";
import { raidNightOpening, scheduleRaidOpenings } from "./raidOpenings.ts";
import type { Clock, Repositories, StoredRaidSeries, UnitOfWork } from "./ports.ts";

function seriesRecord(series: RaidSeries): RaidSeriesRecord {
  return {
    firstStartsAt: series.firstStartsAt.toISOString(),
    raids: series.raids.map((raid) => raid.name),
    softReservesPerPlayer: series.softReservesPerPlayer,
    audience: eventAudience(series.role),
  };
}

/** Keeps the series' nights due now as events, each opened the day after the role's previous raid; returns their ids. */
async function planNights(
  { events, raidSeries }: Repositories,
  series: StoredRaidSeries,
  now: Date,
): Promise<string[]> {
  const nights = nightsToPlan(series, now);
  const eventIds: string[] = [];
  for (const startsAt of nights) {
    const eventId = await events.create(
      {
        kind: "raid",
        title: undefined,
        startsAt,
        opensAt: await raidNightOpening(events, { startsAt, role: series.role }, now),
        seriesId: series.id,
        raidIds: series.raids.map((raid) => raid.id),
        softReservesPerPlayer: series.softReservesPerPlayer,
        role: series.role,
      },
      series.createdBy,
    );
    eventIds.push(eventId);
  }
  const latest = nights.at(-1);
  if (latest !== undefined) {
    await raidSeries.setPlannedUntil(series.id, latest);
    await scheduleRaidOpenings(events, series.role, now);
  }
  return eventIds;
}

interface RaidCalendarDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  /** The guild's Discord server, whose roles a series may be reserved to. */
  guild: GuildGateway;
}

/**
 * The raid calendar (owner's request of 30 November): raid nights planned every week, kept as events weeks ahead,
 * each opened the day after the previous one; until then, members say whether they will come.
 */
export function createRaidCalendar({ unitOfWork, clock, guild }: RaidCalendarDependencies) {
  return {
    /**
     * An officer plans a raid night every week from the first one, as they would plan one night: which raids, how
     * many soft reserves, which Discord role. The first night opens at once, unless the role has a raid before it.
     */
    async createSeries(officer: Member, first: NewRaidEvent, reason: string): Promise<void> {
      const motive = checkOfficerAction(officer, reason);
      const role = await chooseEventRole(guild, first.roleId);
      const now = clock();
      await unitOfWork.run(async (repositories) => {
        const known = await repositories.raids.listAll();
        const refusal = newEventRefusal(first, now, new Set(known.map((raid) => raid.id)));
        if (refusal !== undefined) {
          throw new ValidationError(refusal);
        }
        const planned = { ...first, firstStartsAt: first.startsAt, role };
        const seriesId = await repositories.raidSeries.create(planned, officer.id);
        const series = await repositories.raidSeries.findActive(seriesId);
        if (series === undefined) {
          throw new Error("The raid series just created is missing");
        }
        await planNights(repositories, series, now);
        await repositories.journal.record({
          actorId: officer.id,
          action: "raidSeries.create",
          entity: "raidSeries",
          entityId: seriesId,
          before: null,
          after: seriesRecord(series),
          reason: motive,
        });
      });
    },

    /** The series still planning nights, for the officers. */
    listSeries(): Promise<RaidSeries[]> {
      return unitOfWork.run(({ raidSeries }) => raidSeries.listActive());
    },

    /**
     * An officer stops a series: no more night is planned, and those not opened yet leave the calendar with their
     * answers. The nights opened already stay, on Discord too: an officer deletes them as any event.
     */
    async stopSeries(officer: Member, seriesId: string, reason: string): Promise<void> {
      const motive = checkOfficerAction(officer, reason);
      const now = clock();
      await unitOfWork.run(async ({ raidSeries, events, journal }) => {
        const series = await raidSeries.findActive(seriesId);
        if (series === undefined) {
          throw new ValidationError("Cette programmation est déjà arrêtée.");
        }
        await raidSeries.stop(seriesId, now);
        const removedNights = await events.deleteUnopenedOfSeries(seriesId, now);
        await scheduleRaidOpenings(events, series.role, now);
        await journal.record({
          actorId: officer.id,
          action: "raidSeries.stop",
          entity: "raidSeries",
          entityId: seriesId,
          before: null,
          after: { ...seriesRecord(series), removedNights },
          reason: motive,
        });
      });
    },

    /** Keeps the nights of every series as events up to the calendar's horizon: run every 5 minutes. */
    planDue(): Promise<number> {
      const now = clock();
      return unitOfWork.run(async (repositories) => {
        let planned = 0;
        for (const series of await repositories.raidSeries.listActive()) {
          planned += (await planNights(repositories, series, now)).length;
        }
        return planned;
      });
    },

    /** The raid nights to come, open or not, with whether the members will come. */
    listNights(viewer: Member): Promise<CalendarNight[]> {
      const now = clock();
      const since = new Date(now.getTime() - EVENT_LISTED_AFTER_START_MS);
      return unitOfWork.run(async ({ events, availabilities }) => {
        const upcoming = await events.listStartingAfter(since, "raid");
        const answers = await availabilities.listByEvents(upcoming.map((event) => event.id));
        return calendarNights(upcoming, answers, viewer.id, now);
      });
    },

    /**
     * The member says whether they will come to a night not opened yet. Only the holders of its role answer, as they
     * alone sign up; a member who answered already may change their answer.
     */
    async setAvailability(member: Member, eventId: string, available: boolean): Promise<void> {
      const now = clock();
      const found = await unitOfWork.run(async ({ events, availabilities }) => {
        const event = await events.findById(eventId);
        const answers = event && (await availabilities.listByEvents([event.id]));
        return event && { event, answered: answers?.some((answer) => answer.memberId === member.id) === true };
      });
      if (found === undefined || found.event.kind !== "raid") {
        throw new ValidationError("Ce raid n'existe plus.");
      }
      if (isEventOpen(found.event, now)) {
        throw new ValidationError(NIGHT_ALREADY_OPEN);
      }
      if (!found.answered) {
        await checkEventRole(guild, member, found.event.role);
      }
      await unitOfWork.run(({ availabilities }) => availabilities.save(eventId, member.id, available, now));
    },
  };
}
