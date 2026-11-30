import { isEventOpen, type GuildEvent } from "./events.ts";

/** Whether a member will come to a night of the calendar not opened yet: no character, only for the officers. */
export interface Availability {
  eventId: string;
  memberId: string;
  /** Their main character's name, else their Discord name. */
  memberName: string;
  /** Their main character's class; none without one. */
  memberClass: string | undefined;
  available: boolean;
}

/** A raid night of the calendar, as a member sees it. */
export interface CalendarNight {
  event: GuildEvent;
  /** Open: on Discord, to sign-ups and soft reserves; until then, members only say whether they come. */
  open: boolean;
  coming: Availability[];
  away: Availability[];
  /** The viewer's answer; none yet. */
  mine: boolean | undefined;
}

/** The raid nights to come with the members' answers, by member name. */
export function calendarNights(
  events: readonly GuildEvent[],
  availabilities: readonly Availability[],
  viewerId: string,
  now: Date,
): CalendarNight[] {
  return events.map((event) => {
    const answers = availabilities
      .filter((availability) => availability.eventId === event.id)
      .sort((left, right) => left.memberName.localeCompare(right.memberName, "fr"));
    return {
      event,
      open: isEventOpen(event, now),
      coming: answers.filter((answer) => answer.available),
      away: answers.filter((answer) => !answer.available),
      mine: answers.find((answer) => answer.memberId === viewerId)?.available,
    };
  });
}

/** Why a member cannot say any more whether they come: the night is open, they sign up instead. */
export const NIGHT_ALREADY_OPEN = "Ce raid est ouvert : inscrivez-vous sur sa page pour dire si vous venez.";
