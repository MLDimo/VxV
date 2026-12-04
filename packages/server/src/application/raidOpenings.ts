import { daysLater } from "../domain/dateTime.ts";
import type { EventRole } from "../domain/eventRoles.ts";
import type { GuildEvent } from "../domain/events.ts";
import { nightOpening } from "../domain/raidSeries.ts";
import type { EventRepository } from "./ports.ts";

/** A raid night started this many days ago or more opens nothing any more: the day after it at 9:00 is past. */
const PREVIOUS_NIGHT_DAYS = 2;

/** The raid nights of the role that may still delay an opening, soonest first. */
async function nightsOfRole(events: EventRepository, role: EventRole | undefined, now: Date): Promise<GuildEvent[]> {
  const nights = await events.listStartingAfter(daysLater(now, -PREVIOUS_NIGHT_DAYS), "raid");
  return nights.filter((night) => night.role?.id === role?.id);
}

/** When a new raid night of the role, starting then, opens: the day after the role's raid night before it. */
export async function raidNightOpening(
  events: EventRepository,
  { startsAt, role }: Pick<GuildEvent, "startsAt" | "role">,
  now: Date,
): Promise<Date> {
  const before = (await nightsOfRole(events, role, now)).filter((night) => night.startsAt < startsAt).at(-1);
  return nightOpening(before?.startsAt, now);
}

/**
 * Only the next raid night of the role is open: each one not opened yet opens the day after the night before it.
 * Run once a raid night of the role is planned or deleted; the nights opened already stay open.
 */
export async function scheduleRaidOpenings(
  events: EventRepository,
  role: EventRole | undefined,
  now: Date,
): Promise<void> {
  let previous: Date | undefined;
  for (const night of await nightsOfRole(events, role, now)) {
    if (night.opensAt > now) {
      const opensAt = nightOpening(previous, now);
      if (opensAt.getTime() !== night.opensAt.getTime()) {
        await events.setOpensAt(night.id, opensAt);
      }
    }
    previous = night.startsAt;
  }
}
