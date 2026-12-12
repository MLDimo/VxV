import { instantToWallClock } from "./dateTime.ts";
import type { EventRole } from "./eventRoles.ts";
import { formatDateTime } from "./labels.ts";

export interface RaidSummary {
  id: string;
  name: string;
}

/** A raid night, or a PvP outing (owner's request of 7 October): both signed up the same way. */
export const EVENT_KINDS = ["raid", "pvp"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export interface GuildEvent {
  id: string;
  kind: EventKind;
  /** A PvP outing's title; a raid night is named after its raids (eventTitle). */
  title: string | undefined;
  startsAt: Date;
  /**
   * Until then, a night of the raid calendar is only in the calendar: no Discord message, sign-up nor soft reserve;
   * an event planned alone opens at its creation.
   */
  opensAt: Date;
  /** None for a PvP outing, which has no loot. */
  softReservesPerPlayer: number;
  /** One or several raids played the same evening, by name; none for a PvP outing. */
  raids: RaidSummary[];
  /** The Discord role whose holders alone may sign up; none: everybody on the guild's Discord server. */
  role: EventRole | undefined;
  /** Sign-up message published by the bot on Discord, once it exists. */
  discordMessageId: string | undefined;
  /** The event's own Discord channel, when the officer asked for one. */
  channel: EventChannel | undefined;
}

/**
 * A raid night's own Discord channel (owner's request of 8 December): asked for at the event's creation, opened with
 * its Discord message, seen only by the event's role, closed (deleted from Discord) at the end of the raid.
 */
export type EventChannel = { status: "wanted" } | { status: "open"; id: string } | { status: "closed" };

/** The name of the event's channel: "raid-DD-MM", its day and month in Paris (Discord drops a "/"). */
export function eventChannelName(startsAt: Date): string {
  const [, month = "", day = ""] = instantToWallClock(startsAt).slice(0, "YYYY-MM-DD".length).split("-");
  return `raid-${day}-${month}`;
}

/** A raid night as an officer plans it, on the website, with Discord's /vxv_raid or in game. */
export interface NewRaidEvent {
  startsAt: Date;
  raidIds: string[];
  softReservesPerPlayer: number;
  /** The Discord role chosen among eventRoleChoices: its holders alone may sign up (@everyone: everybody). */
  roleId: string;
  /** Whether the night has its own Discord channel (EventChannel); none: without. */
  withChannel?: boolean;
}

/** A PvP outing as an officer plans it, on the website or with Discord's /vxv_pvp: its title instead of raids. */
export interface NewPvpEvent {
  title: string;
  startsAt: Date;
  /** As a raid night's. */
  roleId: string;
}

/** An event as it is kept: the role chosen, found on the guild's Discord server. */
export interface PlannedEvent extends Omit<NewRaidEvent, "roleId"> {
  kind: EventKind;
  title: string | undefined;
  role: EventRole | undefined;
  opensAt: Date;
  /** The raid calendar's series the night belongs to; none for an event planned alone. */
  seriesId?: string;
}

/** Whether the event is open: on Discord, to sign-ups and soft reserves. */
export function isEventOpen(event: Pick<GuildEvent, "opensAt">, now: Date): boolean {
  return now.getTime() >= event.opensAt.getTime();
}

/** Why a member cannot sign up nor choose soft reserves yet. */
export function notOpenRefusal(event: Pick<GuildEvent, "opensAt">): string {
  return `Les inscriptions et les SR de ce raid ouvrent le ${formatDateTime(event.opensAt)} : d'ici là, dites seulement si vous venez dans le calendrier.`;
}

/** Why an officer cannot open a raid night now: it is open already. */
export const ALREADY_OPEN = "Cette soirée est déjà ouverte : inscriptions et SR y sont possibles.";

/** A raid night without soft reserve (owner's request of 21 November): every item goes to a free roll. */
export const MIN_SOFT_RESERVES = 0;
export const DEFAULT_SOFT_RESERVES = 1;
export const MAX_SOFT_RESERVES = 10;

/** The event's page on the website: a raid night's, or a PvP outing's. */
export function eventPath({ id, kind }: Pick<GuildEvent, "id" | "kind">): string {
  return kind === "pvp" ? `/pvp/evenements/${id}` : `/evenements/${id}`;
}

/** Why an officer cannot delete an event: what happened during it stays in the guild's history. */
export const EVENT_WITH_HISTORY =
  "Cet événement a déjà des présents, des loots ou un exploit du Hall of Fame : il ne peut plus être supprimé.";

/** The page listing the upcoming events of this kind. */
export function eventsPath(kind: EventKind): string {
  return kind === "pvp" ? "/pvp" : "/raid";
}

/** Upcoming events stay listed a few hours after their start, while the raid is being played. */
export const EVENT_LISTED_AFTER_START_MS = 6 * 60 * 60 * 1000;

export const MAX_EVENT_TITLE_LENGTH = 60;

/** Why an event cannot start then, or undefined. */
function startRefusal(startsAt: Date, now: Date): string | undefined {
  if (Number.isNaN(startsAt.getTime())) {
    return "La date et l'heure de l'événement sont invalides.";
  }
  if (startsAt.getTime() <= now.getTime()) {
    return "L'événement doit commencer dans le futur.";
  }
  return undefined;
}

/** Why an officer may not create this raid night, or undefined when it is valid. */
export function newEventRefusal(event: NewRaidEvent, now: Date, knownRaidIds: ReadonlySet<string>): string | undefined {
  const refusal = startRefusal(event.startsAt, now);
  if (refusal !== undefined) {
    return refusal;
  }
  if (event.raidIds.length === 0) {
    return "Choisissez au moins un raid.";
  }
  if (event.raidIds.some((raidId) => !knownRaidIds.has(raidId))) {
    return "Un des raids choisis n'existe pas.";
  }
  const count = event.softReservesPerPlayer;
  if (!Number.isInteger(count) || count < MIN_SOFT_RESERVES || count > MAX_SOFT_RESERVES) {
    return `Le nombre de SR par joueur doit être compris entre ${MIN_SOFT_RESERVES} et ${MAX_SOFT_RESERVES}.`;
  }
  return undefined;
}

/** Why an officer may not create this PvP outing, or undefined when it is valid. */
export function newPvpEventRefusal(event: NewPvpEvent, now: Date): string | undefined {
  const title = event.title.trim();
  if (title === "" || title.length > MAX_EVENT_TITLE_LENGTH) {
    return `Donnez un titre à l'événement (${MAX_EVENT_TITLE_LENGTH} caractères au plus).`;
  }
  return startRefusal(event.startsAt, now);
}
