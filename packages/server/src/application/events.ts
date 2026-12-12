import { eventAudience } from "../domain/eventRoles.ts";
import {
  ALREADY_OPEN,
  EVENT_LISTED_AFTER_START_MS,
  EVENT_WITH_HISTORY,
  isEventOpen,
  newEventRefusal,
  newPvpEventRefusal,
  type EventKind,
  type GuildEvent,
  type NewPvpEvent,
  type NewRaidEvent,
  type PlannedEvent,
} from "../domain/events.ts";
import type { EventRecord } from "../domain/journal.ts";
import type { Member } from "../domain/members.ts";
import type { GuildGateway } from "./discordPorts.ts";
import { ValidationError } from "./errors.ts";
import { chooseEventRole, listEventRoleChoices } from "./eventRoles.ts";
import { checkOfficerAction } from "./officerActions.ts";
import { raidNightOpening, scheduleRaidOpenings } from "./raidOpenings.ts";
import type { Clock, Repositories, UnitOfWork } from "./ports.ts";

const EVENT_GONE = "Cet événement n'existe plus.";

/** What the journal keeps about the event, its raids by name. */
function eventRecord(
  event: Pick<GuildEvent, "startsAt" | "title" | "softReservesPerPlayer" | "role">,
  raidNames: string[],
  withChannel: boolean,
): EventRecord {
  return {
    startsAt: event.startsAt.toISOString(),
    title: event.title,
    raids: raidNames,
    softReservesPerPlayer: event.softReservesPerPlayer,
    audience: eventAudience(event.role),
    ...(withChannel ? { channel: true } : {}),
  };
}

interface EventsDependencies {
  unitOfWork: UnitOfWork;
  clock: Clock;
  /** The guild's Discord server, whose roles an event may be reserved to. */
  guild: GuildGateway;
}

export function createEvents({ unitOfWork, clock, guild }: EventsDependencies) {
  /** Keeps the event and its creation in the journal. */
  async function plan(
    { events, journal }: Repositories,
    officer: Member,
    event: PlannedEvent,
    raidNames: string[],
    motive: string,
  ): Promise<string> {
    const eventId = await events.create(event, officer.id);
    await journal.record({
      actorId: officer.id,
      action: "event.create",
      entity: "event",
      entityId: eventId,
      before: null,
      after: eventRecord(event, raidNames, event.withChannel === true),
      reason: motive,
    });
    return eventId;
  }

  return {
    listRaids() {
      return unitOfWork.run(({ raids }) => raids.listAll());
    },

    listRoleChoices: () => listEventRoleChoices(guild),

    /**
     * An officer plans a raid night: when, which raids, how many soft reserves each player gets, the Discord role
     * whose holders alone may sign up, and whether it has its own Discord channel.
     */
    async createEvent(officer: Member, event: NewRaidEvent, reason: string): Promise<string> {
      const motive = checkOfficerAction(officer, reason);
      const role = await chooseEventRole(guild, event.roleId);
      const now = clock();
      return unitOfWork.run(async (repositories) => {
        const known = await repositories.raids.listAll();
        const refusal = newEventRefusal(event, now, new Set(known.map((raid) => raid.id)));
        if (refusal !== undefined) {
          throw new ValidationError(refusal);
        }
        const raidNames = known.filter((raid) => event.raidIds.includes(raid.id)).map((raid) => raid.name);
        const opensAt = await raidNightOpening(repositories.events, { startsAt: event.startsAt, role }, now);
        const planned: PlannedEvent = { ...event, kind: "raid", title: undefined, role, opensAt };
        const eventId = await plan(repositories, officer, planned, raidNames, motive);
        await scheduleRaidOpenings(repositories.events, role, now);
        return eventId;
      });
    },

    /** An officer plans a PvP outing: its title, when, and the Discord role whose holders alone may sign up. */
    async createPvpEvent(officer: Member, event: NewPvpEvent, reason: string): Promise<string> {
      const motive = checkOfficerAction(officer, reason);
      const refusal = newPvpEventRefusal(event, clock());
      if (refusal !== undefined) {
        throw new ValidationError(refusal);
      }
      const role = await chooseEventRole(guild, event.roleId);
      const planned: PlannedEvent = {
        kind: "pvp",
        title: event.title.trim(),
        startsAt: event.startsAt,
        raidIds: [],
        softReservesPerPlayer: 0,
        role,
        opensAt: clock(),
      };
      return unitOfWork.run((repositories) => plan(repositories, officer, planned, [], motive));
    },

    /**
     * An officer deletes an event, with its sign-ups and soft reserves; returns it, for its Discord message to go.
     * An event with history (present players, loots, a painting of the Hall of Fame) stays.
     */
    async deleteEvent(officer: Member, eventId: string, reason: string): Promise<GuildEvent> {
      const motive = checkOfficerAction(officer, reason);
      return unitOfWork.run(async ({ events, journal }) => {
        const event = await events.findById(eventId);
        if (event === undefined) {
          throw new ValidationError(EVENT_GONE);
        }
        if (await events.hasHistory(eventId)) {
          throw new ValidationError(EVENT_WITH_HISTORY);
        }
        await events.delete(eventId);
        if (event.kind === "raid") {
          await scheduleRaidOpenings(events, event.role, clock());
        }
        await journal.record({
          actorId: officer.id,
          action: "event.delete",
          entity: "event",
          entityId: eventId,
          before: eventRecord(
            event,
            event.raids.map((raid) => raid.name),
            event.channel !== undefined,
          ),
          after: null,
          reason: motive,
        });
        return event;
      });
    },

    /**
     * An officer opens a raid night of the calendar before its turn (owner's request of 12 December): sign-ups and
     * soft reserves at once, next to the night open already. The caller then publishes its Discord message.
     */
    async openNow(officer: Member, eventId: string, reason: string): Promise<void> {
      const motive = checkOfficerAction(officer, reason);
      const now = clock();
      await unitOfWork.run(async ({ events, journal }) => {
        const event = await events.findById(eventId);
        if (event === undefined) {
          throw new ValidationError(EVENT_GONE);
        }
        if (isEventOpen(event, now)) {
          throw new ValidationError(ALREADY_OPEN);
        }
        await events.setOpensAt(eventId, now);
        await journal.record({
          actorId: officer.id,
          action: "event.open",
          entity: "event",
          entityId: eventId,
          before: { opensAt: event.opensAt.toISOString() },
          after: eventRecord(
            event,
            event.raids.map((raid) => raid.name),
            event.channel !== undefined,
          ),
          reason: motive,
        });
      });
    },

    getEvent(eventId: string): Promise<GuildEvent | undefined> {
      return unitOfWork.run(({ events }) => events.findById(eventId));
    },

    /**
     * Events of this kind still to come, or started a few hours ago, and open: the raid calendar's nights not opened
     * yet are only in the calendar.
     */
    async listUpcoming(kind: EventKind): Promise<GuildEvent[]> {
      const now = clock();
      const since = new Date(now.getTime() - EVENT_LISTED_AFTER_START_MS);
      const upcoming = await unitOfWork.run(({ events }) => events.listStartingAfter(since, kind));
      return upcoming.filter((event) => isEventOpen(event, now));
    },
  };
}
