import { daysLater } from "./dateTime.ts";
import type { EventRole } from "./eventRoles.ts";
import type { RaidSummary } from "./events.ts";

/** A raid night every week from a first one, until an officer stops it (owner's request of 30 November). */
export interface RaidSeries {
  id: string;
  firstStartsAt: Date;
  raids: RaidSummary[];
  softReservesPerPlayer: number;
  role: EventRole | undefined;
  /** The start of the latest night kept as an event; none before the first. */
  plannedUntil: Date | undefined;
}

/** A series as an officer plans it: its first night, then the same day and time every week. */
export interface NewRaidSeries {
  firstStartsAt: Date;
  raidIds: string[];
  softReservesPerPlayer: number;
  role: EventRole | undefined;
}

/** The series' nights are kept as events this many weeks ahead: the calendar shows them. */
export const SERIES_WEEKS_AHEAD = 8;
const DAYS_PER_WEEK = 7;
/** A night opens (Discord message, sign-ups, soft reserves) the day after the previous one, at this hour in Paris. */
export const NIGHT_OPENING_HOUR = 9;
const NIGHT_OPENING_TIME = `${String(NIGHT_OPENING_HOUR).padStart(2, "0")}:00`;

/** A night of a series to keep as an event. */
export interface SeriesNight {
  startsAt: Date;
  opensAt: Date;
}

/**
 * The nights of the series to keep as events now: every week after the latest kept, up to the calendar's horizon,
 * still to come. The first night opens at once; each other one the day after the previous week's.
 */
export function nightsToPlan(series: Pick<RaidSeries, "firstStartsAt" | "plannedUntil">, now: Date): SeriesNight[] {
  const horizon = daysLater(now, SERIES_WEEKS_AHEAD * DAYS_PER_WEEK);
  const nights: SeriesNight[] = [];
  for (let week = 0; ; week += 1) {
    const startsAt = daysLater(series.firstStartsAt, week * DAYS_PER_WEEK);
    if (startsAt > horizon) {
      return nights;
    }
    const kept = series.plannedUntil !== undefined && startsAt <= series.plannedUntil;
    if (!kept && startsAt > now) {
      const opensAt = week === 0 ? now : daysLater(daysLater(startsAt, -DAYS_PER_WEEK), 1, NIGHT_OPENING_TIME);
      nights.push({ startsAt, opensAt });
    }
  }
}
