import { customTitleDuration } from "./customTitles.ts";
import type {
  BetCreationRecord,
  BetEndRecord,
  CustomTitleRecord,
  DuelRecord,
  MissionCloseRecord,
  MissionCreationRecord,
  SeasonStartRecord,
  EventRecord,
  ExclusionRecord,
  JournalAction,
  RaidSeriesRecord,
  JournalEntry,
  LegendChapterRecord,
  LegendExploitRecord,
  LootCorrectionRecord,
  LootCouncilRecord,
  RaidLogImportRecord,
  SoftReserveOverrideRecord,
  TitleGiveRecord,
} from "./journal.ts";
import {
  count,
  formatDateTime,
  formatGold,
  formatPlace,
  formatTitleWeek,
  formatWeekly,
  LOOT_METHOD_LABELS,
  raidTitle,
  softReserveCount,
} from "./labels.ts";
import type { RosterImportSummary } from "./roster.ts";

export const JOURNAL_ACTION_LABELS: Record<JournalAction, string> = {
  "roster.import": "Import de la liste de guilde",
  "event.create": "Création d'un événement",
  "event.delete": "Événement supprimé",
  "event.open": "Soirée publiée avant son tour",
  "raidSeries.create": "Raids programmés chaque semaine",
  "raidSeries.stop": "Programmation de raids arrêtée",
  "exclusion.add": "Objet exclu des SR",
  "exclusion.remove": "Objet de nouveau réservable",
  "softReserve.override": "SR corrigées par un officier",
  "raid.import": "Import du journal d'un raid",
  "loot.council": "Objet attribué au loot council",
  "loot.correct": "Loot corrigé par un officier",
  "bet.create": "Ouverture d'un pari",
  "bet.result": "Résultat d'un pari",
  "bet.cancel": "Pari annulé",
  "season.start": "Nouvelle saison",
  "mission.create": "Publication d'une mission",
  "mission.close": "Résultat d'une mission",
  "title.give": "Titre donné par un officier",
  "title.custom": "Titre fait main donné",
  "title.takeBack": "Titre fait main retiré",
  "duel.result": "Résultat d'un duel saisi par un officier",
  "duel.cancel": "Duel annulé par un officier",
  "legend.chapter": "Nouveau chapitre du Hall of Fame",
  "legend.publish": "Tableau publié au Hall of Fame",
  "legend.refuse": "Proposition du Hall of Fame refusée",
};

export function describeRosterImport(summary: RosterImportSummary): string {
  return [
    count(summary.added.length, "ajouté"),
    count(summary.left.length, "départ"),
    count(summary.rejoined.length, "retour"),
    count(summary.classChanged.length, "changement de classe", "changements de classe"),
    `${count(summary.inGuild, "personnage")} dans la guilde`,
  ].join(", ");
}

function describeEvent(event: EventRecord): string {
  const parts = [`${event.title ?? raidTitle(event.raids)}, le ${formatDateTime(new Date(event.startsAt))}`];
  if (event.softReservesPerPlayer > 0) {
    parts.push(`${softReserveCount(event.softReservesPerPlayer)} par joueur`);
  }
  const audience = event.audience === undefined ? "" : `. ${event.audience}`;
  const channel = event.channel === true ? ", avec son salon Discord" : "";
  return `${parts.join(", ")}${audience}${channel}`;
}

function describeRaidSeries(series: RaidSeriesRecord): string {
  const first = new Date(series.firstStartsAt);
  const parts = [`${raidTitle(series.raids)}, ${formatWeekly(first)} dès le ${formatDateTime(first)}`];
  if (series.softReservesPerPlayer > 0) {
    parts.push(`${softReserveCount(series.softReservesPerPlayer)} par joueur`);
  }
  const removed =
    series.removedNights === undefined ? "" : ` ; soirées retirées du calendrier : ${String(series.removedNights)}`;
  return `${parts.join(", ")}. ${series.audience}${removed}`;
}

function describeExclusion(exclusion: ExclusionRecord): string {
  const where = `${raidTitle(exclusion.raids)}, ${formatDateTime(new Date(exclusion.eventStartsAt))}`;
  const removed =
    exclusion.removedSoftReserves.length > 0 ? ` ; SR retirées : ${exclusion.removedSoftReserves.join(", ")}` : "";
  return `« ${exclusion.itemName} » (${where})${removed}`;
}

function itemList(names: readonly string[]): string {
  return names.length === 0 ? "aucune" : names.map((name) => `« ${name} »`).join(", ");
}

function describeOverride(override: SoftReserveOverrideRecord): string {
  const where = `${raidTitle(override.raids)}, ${formatDateTime(new Date(override.eventStartsAt))}`;
  return `SR de ${override.characterName} (${where}) : avant ${itemList(override.before)} ; après ${itemList(override.after)}`;
}

/** "2 boss tués, 12 présents, 5 objets ajoutés", then what the website did not know. */
export function describeRaidLogImport(record: Omit<RaidLogImportRecord, "raids" | "eventStartsAt">): string {
  const parts = [
    `${count(record.kills, "boss", "boss")} tué${record.kills === 1 ? "" : "s"}`,
    count(record.present, "présent"),
    count(record.loots, "objet ajouté", "objets ajoutés"),
  ];
  if (record.unknownCharacters.length > 0) {
    parts.push(`personnages inconnus de la liste de guilde : ${record.unknownCharacters.join(", ")}`);
  }
  if (record.unknownLoots > 0) {
    parts.push(
      count(record.unknownLoots, "objet hors des raids de l'événement", "objets hors des raids de l'événement"),
    );
  }
  return parts.join(", ");
}

function describeLootCouncil(record: LootCouncilRecord): string {
  const where = `${raidTitle(record.raids)}, ${formatDateTime(new Date(record.eventStartsAt))}`;
  return `Objet « ${record.itemName} » attribué à ${record.characterName} au loot council (${where})`;
}

function describeLootCorrection(record: LootCorrectionRecord): string {
  const where = `${raidTitle(record.raids)}, ${formatDateTime(new Date(record.eventStartsAt))}`;
  const side = ({ winnerName, method }: LootCorrectionRecord["before"]) =>
    `${winnerName} (${LOOT_METHOD_LABELS[method]})`;
  return `« ${record.itemName} » (${where}) : ${side(record.before)} → ${side(record.after)}`;
}

function describeBetCreation(record: BetCreationRecord): string {
  return `« ${record.title} » : ${record.choices.join(", ")} ; fermeture le ${formatDateTime(new Date(record.closesAt))}`;
}

function describeBetEnd(record: BetEndRecord): string {
  if (record.winner === undefined) {
    return `« ${record.title} » : cagnotte de ${formatGold(record.pool)} rendue aux parieurs`;
  }
  return (
    `« ${record.title} » : « ${record.winner} » gagne ; cagnotte de ${formatGold(record.pool)}, ` +
    `${count(record.winners, "gagnant")}, ${formatGold(record.organisation)} pour la caisse`
  );
}

function describeMissionCreation(record: MissionCreationRecord): string {
  return (
    `« ${record.title} », ${formatGold(record.reward)} à gagner, ` +
    `du ${formatDateTime(new Date(record.startsAt))} au ${formatDateTime(new Date(record.endsAt))}`
  );
}

function describeMissionClose(record: MissionCloseRecord): string {
  const winners = record.winners.map(
    (winner) => `${formatPlace(winner.rank)} ${winner.name} (${formatGold(winner.amount)})`,
  );
  return `« ${record.title} » : ${winners.length === 0 ? "aucun gagnant" : winners.join(", ")}`;
}

function describeDuel(record: DuelRecord): string {
  const duel = `${record.challenger} contre ${record.opponent}, ${formatDateTime(new Date(record.scheduledAt))}`;
  return record.winner === undefined ? duel : `${duel} : ${record.winner} gagne`;
}

/** One-line description of what an officer action changed, as the website and the addon show it. */
export function describeJournalEntry(entry: JournalEntry): string {
  switch (entry.action) {
    case "roster.import":
      return describeRosterImport(entry.after as RosterImportSummary);
    case "event.create":
      return describeEvent(entry.after as EventRecord);
    case "event.delete":
      return describeEvent(entry.before as EventRecord);
    case "event.open":
      return describeEvent(entry.after as EventRecord);
    case "raidSeries.create":
    case "raidSeries.stop":
      return describeRaidSeries(entry.after as RaidSeriesRecord);
    case "exclusion.add":
    case "exclusion.remove":
      return describeExclusion(entry.after as ExclusionRecord);
    case "softReserve.override":
      return describeOverride(entry.after as SoftReserveOverrideRecord);
    case "raid.import": {
      const record = entry.after as RaidLogImportRecord;
      return `${raidTitle(record.raids)}, ${formatDateTime(new Date(record.eventStartsAt))} : ${describeRaidLogImport(record)}`;
    }
    case "loot.council":
      return describeLootCouncil(entry.after as LootCouncilRecord);
    case "loot.correct":
      return describeLootCorrection(entry.after as LootCorrectionRecord);
    case "bet.create":
      return describeBetCreation(entry.after as BetCreationRecord);
    case "bet.result":
    case "bet.cancel":
      return describeBetEnd(entry.after as BetEndRecord);
    case "mission.create":
      return describeMissionCreation(entry.after as MissionCreationRecord);
    case "mission.close":
      return describeMissionClose(entry.after as MissionCloseRecord);
    case "title.give": {
      const record = entry.after as TitleGiveRecord;
      return `${record.title} : ${record.holder}, ${formatTitleWeek(record.week)}`;
    }
    case "title.custom": {
      const record = entry.after as CustomTitleRecord;
      return `${record.title} : ${record.holder}, ${customTitleDuration(record.untilReset)}`;
    }
    case "title.takeBack": {
      const record = entry.before as CustomTitleRecord;
      return `${record.title} : repris à ${record.holder}`;
    }
    case "duel.result":
    case "duel.cancel":
      return describeDuel(entry.after as DuelRecord);
    case "legend.chapter": {
      const record = entry.after as LegendChapterRecord;
      return record.period === "" ? record.title : `${record.title} (${record.period})`;
    }
    case "legend.publish": {
      const record = entry.after as LegendExploitRecord;
      return `« ${record.title} », ${record.rarity ?? ""}, chapitre ${record.chapter ?? ""}`;
    }
    case "legend.refuse":
      return `« ${(entry.before as LegendExploitRecord).title} »`;
    case "season.start":
      return `Saison ${String((entry.after as SeasonStartRecord).number)} : les classements par saison repartent de zéro`;
  }
}
