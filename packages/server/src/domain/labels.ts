import type { StakeStanding } from "./bets.ts";
import { GUILD_TIME_ZONE } from "./dateTime.ts";
import type { GuildEvent } from "./events.ts";
import type { LootMethod } from "./history.ts";
import type { SignupRole, SignupStatus } from "./signups.ts";

/** French wording shared by the website and the bot. */

/** "1 personnage", "3 personnages". */
export function count(value: number, singular: string, plural = `${singular}s`): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

/** Acronyms are invariable in French: "1 SR", "2 SR". */
export function softReserveCount(value: number): string {
  return count(value, "SR", "SR");
}

const DATE_TIME = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: GUILD_TIME_ZONE,
});
const EVENT_DATE = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: GUILD_TIME_ZONE,
});

/** Short date and time, for lists: "10/12/2026 21:00". */
export function formatDateTime(date: Date): string {
  return DATE_TIME.format(date);
}

const SHORT_DAY = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: GUILD_TIME_ZONE,
});
const SHORT_TIME = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: GUILD_TIME_ZONE });

/** Short day and time of a raid night, for a card: "jeu. 10 déc. · 21h00". */
export function formatShortEventDate(date: Date): string {
  const day = SHORT_DAY.format(date).replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
  return `${day} · ${SHORT_TIME.format(date).replace(":", "h")}`;
}

const WEEKDAY = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: GUILD_TIME_ZONE });

/** The day and time of a raid night every week, from its first one: "chaque mercredi à 21:00". */
export function formatWeekly(firstStartsAt: Date): string {
  return `chaque ${WEEKDAY.format(firstStartsAt)} à ${SHORT_TIME.format(firstStartsAt)}`;
}

const MONTH = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: GUILD_TIME_ZONE });

/** The month of a date, as a calendar heads it: "Décembre 2026". */
export function formatMonth(date: Date): string {
  return MONTH.format(date).replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
}

/** Full date and time of a raid night: "jeudi 10 décembre 2026 à 21:00". */
export function formatEventDate(date: Date): string {
  return EVENT_DATE.format(date);
}

const TITLE_WEEK = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/** The week of the titles, from its Wednesday "2026-10-07": "semaine du 7 octobre". */
export function formatTitleWeek(week: string): string {
  return `semaine du ${TITLE_WEEK.format(new Date(`${week}T00:00:00Z`))}`;
}

const MS_PER_MINUTE = 60 * 1000;
const MINUTES_PER_HOUR = 60;

/** "1 h 05", "45 min". */
export function formatDuration(durationMs: number): string {
  const minutes = Math.round(durationMs / MS_PER_MINUTE);
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  return hours > 0 ? `${String(hours)} h ${String(rest).padStart(2, "0")}` : `${String(minutes)} min`;
}

/** Keeps a number with its unit on one line. */
const NO_BREAK = "\u00a0";
const WHOLE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const ODDS = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Gold pieces, with the French thousands separator: "1 000 po". */
export function formatGold(amount: number): string {
  return `${WHOLE.format(amount)}${NO_BREAK}po`;
}

/** A movement of gold: "+500 po", "−850 po". */
export function formatSignedGold(amount: number): string {
  return `${formatSigned(amount)}${NO_BREAK}po`;
}

/** A whole number with its sign and the French thousands separator: "+1 840", "−680", "0". */
export function formatSigned(amount: number): string {
  const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${WHOLE.format(Math.abs(amount))}`;
}

/** Where a stake stands with the treasurer. */
export const STAKE_STANDING_LABELS: Record<StakeStanding, string> = {
  toPay: "À payer",
  paid: "Payée",
  debt: "Dette",
  toCollect: "À verser",
  collected: "Versé",
  settled: "Réglée",
};

/** What one po brings back on a choice: "× 4,50"; a dash while nobody staked on it. */
export function formatOdds(odds: number | undefined): string {
  return odds === undefined ? "—" : `×${NO_BREAK}${ODDS.format(odds)}`;
}

/** A share from 0 to 1, as a whole percentage: "42 %". */
export function formatShare(share: number): string {
  return `${WHOLE.format(share * 100)}${NO_BREAK}%`;
}

/** A place in a ranking: "1er", "2e", "3e". */
export function formatPlace(rank: number): string {
  return rank === 1 ? "1er" : `${String(rank)}e`;
}

const HOURS_PER_DAY = 24;

/** What remains of a span, roughly: "3 j 4 h", else as formatDuration ("5 h 12", "12 min"). */
export function formatRemaining(durationMs: number): string {
  const hours = Math.floor(Math.max(0, durationMs) / (MINUTES_PER_HOUR * MS_PER_MINUTE));
  const days = Math.floor(hours / HOURS_PER_DAY);
  return days > 0 ? `${String(days)} j ${String(hours % HOURS_PER_DAY)} h` : formatDuration(Math.max(0, durationMs));
}

/** Raids of an evening joined in one title: "Onyxia + Mont Hyjal". */
export function raidTitle(raidNames: readonly string[]): string {
  return raidNames.join(" + ");
}

/** An event's name: a PvP outing's title, or a raid night's raids ("Onyxia + Mont Hyjal"). */
export function eventTitle(event: Pick<GuildEvent, "title" | "raids">): string {
  return event.title ?? raidTitle(event.raids.map((raid) => raid.name));
}

export const ROLE_LABELS: Record<SignupRole, { label: string; icon: string }> = {
  tank: { label: "Tank", icon: "🛡️" },
  healer: { label: "Soigneur", icon: "✚" },
  dps: { label: "DPS", icon: "⚔️" },
};

export const LOOT_METHOD_LABELS: Record<LootMethod, string> = {
  soft_reserve: "SR",
  soft_reserve_plus: "SR+",
  free_roll: "Roll libre",
  loot_council: "Loot council",
};

export const STATUS_LABELS: Record<SignupStatus, string> = {
  present: "Présent",
  maybe: "Peut-être",
  late: "En retard",
  bench: "Banc",
  absent: "Absent",
};

/** Usual specialisations by class, offered as suggestions; any text is accepted. */
export const SPEC_SUGGESTIONS: Record<string, string[]> = {
  WARRIOR: ["Armes", "Fureur", "Protection"],
  PALADIN: ["Sacré", "Protection", "Vindicte"],
  HUNTER: ["Maîtrise des bêtes", "Précision", "Survie"],
  ROGUE: ["Assassinat", "Combat", "Finesse"],
  PRIEST: ["Discipline", "Sacré", "Ombre"],
  SHAMAN: ["Élémentaire", "Amélioration", "Restauration"],
  MAGE: ["Arcanes", "Feu", "Givre"],
  WARLOCK: ["Affliction", "Démonologie", "Destruction"],
  DRUID: ["Équilibre", "Combat farouche", "Restauration"],
};
