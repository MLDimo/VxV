import type { ProfessionReading, Recipe } from "../domain/artisans.ts";
import type { Bet, DiscordMessage, NewBet, SettledStake, Stake } from "../domain/bets.ts";
import type { CashMovement, CashMovementKind } from "../domain/cash.ts";
import type { ChifoumiRound } from "../domain/chifoumis.ts";
import type { CustomTitle, NewCustomTitle } from "../domain/customTitles.ts";
import type { Duel, NewDuel } from "../domain/duels.ts";
import type { Appearance, Character } from "../domain/characters.ts";
import type { EventKind, GuildEvent, PlannedEvent, RaidSummary } from "../domain/events.ts";
import type { GameChangeOutcome } from "../domain/gameChanges.ts";
import type { LootMethod, LootRecord } from "../domain/history.ts";
import type { ItemKindReading } from "../domain/itemKinds.ts";
import type { ItemTooltip } from "../domain/itemLooks.ts";
import type { JournalEntry, NewJournalEntry } from "../domain/journal.ts";
import type {
  ExploitImage,
  ExploitPlacement,
  ExploitProposal,
  ExploitRarity,
  ExploitStatus,
} from "../domain/legend.ts";
import type { Member, MemberRole } from "../domain/members.ts";
import type { Availability } from "../domain/raidCalendar.ts";
import type { NewRaidSeries, RaidSeries } from "../domain/raidSeries.ts";
import type { ReminderTarget } from "../domain/reminders.ts";
import type { RosterEntry } from "../domain/roster.ts";
import type { Signup, SignupChoice } from "../domain/signups.ts";
import type { LootItem, PastEventForItem, SoftReserve } from "../domain/softReserves.ts";
import type {
  CounterReading,
  Mission,
  MissionReward,
  MissionRewardRecord,
  MissionType,
  NewMission,
} from "../domain/missions.ts";
import type { RankedStake } from "../domain/ranking.ts";
import type { HeldTitle } from "../domain/rankingBoards.ts";
import type { TitleAward } from "../domain/titles.ts";
import type { LedgerStake } from "../domain/treasury.ts";

export interface DiscordIdentity {
  discordId: string;
  discordName: string;
}

export interface Session {
  /** SHA-256 hash of the session token: the token itself is never stored. */
  id: string;
  memberId: string;
  expiresAt: Date;
}

/** A member as the website shows them: by their main character (name, class, race, sex), else their Discord name. */
export interface MemberLook {
  memberId: string;
  name: string;
  characterClass: string | undefined;
  race: string | undefined;
  sex: "male" | "female" | undefined;
}

export interface MemberRepository {
  /** Creates the member on first sign-in, or refreshes their Discord name and guild roles. */
  saveFromDiscord(identity: DiscordIdentity, roles: readonly MemberRole[]): Promise<Member>;
  /** Undefined when the id is unknown or malformed. */
  findById(id: string): Promise<Member | undefined>;
  listAll(): Promise<Member[]>;
  listLooks(): Promise<MemberLook[]>;
  /** The member's guild roles, as Discord gives them now. */
  setRoles(memberId: string, roles: readonly MemberRole[]): Promise<void>;
}

export interface SessionRepository {
  create(session: Session): Promise<void>;
  /** Member of a session that has not expired at the given instant. */
  findMemberId(sessionId: string, now: Date): Promise<string | undefined>;
  delete(sessionId: string): Promise<void>;
}

/** A link code handed by the website to the companion, by the hash of the code. */
export interface CompanionCode {
  id: string;
  memberId: string;
  /** PKCE challenge sent by the companion when the link started. */
  challenge: string;
  expiresAt: Date;
}

/** A companion's token, by the hash of the token. */
export interface CompanionToken {
  id: string;
  memberId: string;
  expiresAt: Date;
  /** When the member's roles were last read from Discord. */
  rolesCheckedAt: Date;
}

export interface CompanionRepository {
  createCode(code: CompanionCode): Promise<void>;
  /** Removes the code and returns it, unless it expired; expired codes are removed along the way. */
  takeCode(codeId: string, now: Date): Promise<CompanionCode | undefined>;
  createToken(token: CompanionToken): Promise<void>;
  /** A token that has not expired at the given instant. */
  findToken(tokenId: string, now: Date): Promise<CompanionToken | undefined>;
  /** After the roles were read again from Discord: the token lives on. */
  renewToken(tokenId: string, expiresAt: Date, rolesCheckedAt: Date): Promise<void>;
  deleteToken(tokenId: string): Promise<void>;
}

export interface CharacterRepository {
  listAll(): Promise<Character[]>;
  /** Undefined when the id is unknown or malformed. */
  findById(characterId: string): Promise<Character | undefined>;
  /** In the guild and linked to nobody: what a member may claim. */
  listAvailable(): Promise<Character[]>;
  /** Main first, then by name. */
  listByMember(memberId: string): Promise<Character[]>;
  link(characterId: string, memberId: string): Promise<void>;
  unlink(characterId: string): Promise<void>;
  /** Makes this character the member's only main. */
  setMain(memberId: string, characterId: string): Promise<void>;
  add(entries: readonly RosterEntry[]): Promise<void>;
  changeClass(characterId: string, characterClass: string): Promise<void>;
  setInGuild(characterIds: readonly string[], inGuild: boolean): Promise<void>;
  /** The character as the game draws it (for the avatars). */
  setAppearance(characterId: string, appearance: Appearance): Promise<void>;
}

export interface JournalRepository {
  record(entry: NewJournalEntry): Promise<void>;
  /** Latest entries first. */
  listRecent(limit: number): Promise<JournalEntry[]>;
  /** Entries about the event (its creation, exclusions, soft reserve corrections), oldest first. */
  listForEvent(eventId: string): Promise<JournalEntry[]>;
}

export interface RaidRepository {
  /** Raids known from data/raids, by name. */
  listAll(): Promise<RaidSummary[]>;
  /** Bosses of these raids, by raid then position. */
  listBosses(raidIds: readonly string[]): Promise<{ encounterId: number; name: string }[]>;
}

export interface EventRepository {
  create(event: PlannedEvent, createdBy: string): Promise<string>;
  findById(eventId: string): Promise<GuildEvent | undefined>;
  /** Events starting after the given instant, soonest first. */
  listStartingAfter(instant: Date, kind: EventKind): Promise<GuildEvent[]>;
  setDiscordMessage(eventId: string, messageId: string): Promise<void>;
  /** The event's own channel, opened on Discord. */
  setDiscordChannel(eventId: string, channelId: string): Promise<void>;
  /** The event's own channel is closed: deleted from Discord, or never to be opened. */
  closeChannel(eventId: string, at: Date): Promise<void>;
  /** The events started then or before whose own channel is not closed yet (to open, or open), soonest first. */
  listChannelsToClose(startedBefore: Date): Promise<GuildEvent[]>;
  /** When the event opens: sign-ups, soft reserves and its Discord message. */
  setOpensAt(eventId: string, opensAt: Date): Promise<void>;
  /** Whether the event already has history: present players, loots or a painting of the Hall of Fame. */
  hasHistory(eventId: string): Promise<boolean>;
  /** Deletes the event with its sign-ups, soft reserves and exclusions. */
  delete(eventId: string): Promise<void>;
  /** Events starting after "from" and up to "until" that were not reminded yet, soonest first. */
  listToRemind(from: Date, until: Date): Promise<GuildEvent[]>;
  markReminded(eventId: string, at: Date): Promise<void>;
  /** The raid nights with soft reserves starting in the window whose soft reserves' reminder was not sent yet. */
  listSoftReservesToRemind(from: Date, until: Date): Promise<GuildEvent[]>;
  markSoftReservesReminded(eventId: string, at: Date): Promise<void>;
  /** Whether the raid's recap was published on Discord already. */
  isRecapPosted(eventId: string): Promise<boolean>;
  markRecapPosted(eventId: string, at: Date): Promise<void>;
  /**
   * The events open now, still to come, without their Discord message or the channel they asked for: to publish,
   * soonest first.
   */
  listOpenedToAnnounce(now: Date): Promise<GuildEvent[]>;
  /** Deletes the nights of the series not opened yet, which have no sign-up; returns how many. */
  deleteUnopenedOfSeries(seriesId: string, now: Date): Promise<number>;
}

/** The raid calendar's series of weekly raid nights. */
export interface RaidSeriesRepository {
  create(series: NewRaidSeries, createdBy: string): Promise<string>;
  /** The series not stopped, oldest first. */
  listActive(): Promise<StoredRaidSeries[]>;
  findActive(seriesId: string): Promise<StoredRaidSeries | undefined>;
  /** The start of the latest night kept as an event. */
  setPlannedUntil(seriesId: string, startsAt: Date): Promise<void>;
  stop(seriesId: string, at: Date): Promise<void>;
}

/** A series as kept, with the officer who planned it: its nights are created in their name. */
export interface StoredRaidSeries extends RaidSeries {
  createdBy: string;
}

/** Whether the members will come to the nights of the calendar not opened yet. */
export interface AvailabilityRepository {
  save(eventId: string, memberId: string, available: boolean, at: Date): Promise<void>;
  /** The answers to these events, by member name. */
  listByEvents(eventIds: readonly string[]): Promise<Availability[]>;
}

export interface SignupRepository {
  /** Tanks, then healers, then DPS, by character name. */
  listByEvent(eventId: string): Promise<Signup[]>;
  /** The signed-up members' Discord ids, answers and whether they chose soft reserves. */
  listReminderTargets(eventId: string): Promise<ReminderTarget[]>;
  findByMember(eventId: string, memberId: string): Promise<Signup | undefined>;
  /** Creates the sign-up of this character, or updates it, as changed at the given instant. */
  save(signup: SignupChoice & { eventId: string; memberId: string }, changedAt: Date): Promise<void>;
  /** When the member's sign-up and its soft reserves last changed, or undefined without sign-up. */
  changedAt(eventId: string, memberId: string): Promise<{ signup: Date; reserves: Date | undefined } | undefined>;
  delete(eventId: string, characterId: string): Promise<void>;
}

/** The token the production database calls the website's frequent tasks with (supabase/schedules.sql). */
export interface SchedulerRepository {
  token(): Promise<string>;
}

/** What the game says of the raids' items, as an addon read it. */
export interface ItemRepository {
  /** Keeps the kinds of the known items not read yet; returns how many were new. */
  saveKinds(readings: readonly ItemKindReading[]): Promise<number>;
  /** An item's tooltip as the raid files give it; undefined for an item the raids do not drop. */
  tooltip(itemId: number): Promise<ItemTooltip | undefined>;
}

export interface BossLootRepository {
  /** Items dropped by the bosses of these raids, by raid, then boss order, then name; each item once. */
  listForRaids(raidIds: readonly string[]): Promise<LootItem[]>;
}

export interface LootHistoryRepository {
  /** For each item, how many characters signed up to the event already received it. */
  countSignedUpOwners(eventId: string): Promise<Map<number, number>>;
  /** Loots given by one of the methods, latest first. */
  list(limit: number, methods: readonly LootMethod[]): Promise<LootRecord[]>;
  /** Undefined when the id is unknown or malformed. */
  findById(lootId: string): Promise<LootRecord | undefined>;
  /** An officer's correction: who received the item, and how it was given. */
  correct(lootId: string, characterId: string, method: LootMethod): Promise<void>;
  /** For each soft reserve of the event (by reserveKey), what happened at every earlier event, newest first. */
  pastEventsForReserves(eventId: string): Promise<Map<string, PastEventForItem[]>>;
  /** The items received since the instant (all of them without one), by the member of the character. */
  listReceivedSince(since: Date | undefined): Promise<{ memberId: string; at: Date }[]>;
}

export interface SoftReserveRepository {
  listByEvent(eventId: string): Promise<SoftReserve[]>;
  /** The character's soft reserves for the event become exactly these items, as changed at the given instant. */
  replaceForCharacter(eventId: string, characterId: string, itemIds: readonly number[], changedAt: Date): Promise<void>;
  deleteForItem(eventId: string, itemId: number): Promise<void>;
  /**
   * For each character signed up to the event, the items it reserved at its last earlier event on the same raids
   * where it had reserves, but those it ever obtained; by character id.
   */
  listPrevious(eventId: string): Promise<Map<string, number[]>>;
}

export interface ExclusionRepository {
  /** Items the officers excluded from soft reserves for this event. */
  listByEvent(eventId: string): Promise<Set<number>>;
  add(eventId: string, itemId: number): Promise<void>;
  remove(eventId: string, itemId: number): Promise<void>;
}

/** A give read in a raid's log, matched with the guild's characters. */
export interface NewLoot {
  encounterId: number;
  itemId: number;
  characterId: string;
  method: LootMethod;
  lootedAt: Date;
}

/** What the addon recorded during a raid: who was present, and the items given. */
export interface RaidRecordRepository {
  /** Characters present at the event; those already recorded stay. Returns how many were not recorded yet. */
  recordAttendance(eventId: string, characterIds: readonly string[]): Promise<number>;
  /** Adds the gives the event does not have yet (same item, boss and instant), and returns those added. */
  addLoots(eventId: string, loots: readonly NewLoot[]): Promise<NewLoot[]>;
}

/** The record of each raid, as the addon exports it (VXV-LOG text), kept to publish its recap. */
export interface RaidLogRepository {
  find(eventId: string): Promise<string | undefined>;
  save(eventId: string, content: string, receivedAt: Date): Promise<void>;
  /** Events started before the instant, whose record is kept and whose recap is not published yet. */
  listUnannounced(startedBefore: Date): Promise<{ event: GuildEvent; content: string }[]>;
  /** The records of the raids started since the instant (all of them without one), with their start. */
  listStartedSince(since: Date | undefined): Promise<{ startsAt: Date; content: string }[]>;
}

/** What became of the changes made in game, by id. */
export interface GameChangeRepository {
  find(changeId: string): Promise<GameChangeOutcome | undefined>;
  save(outcome: GameChangeOutcome, sentBy: string, receivedAt: Date): Promise<void>;
  /** The event's changes, then the events created in game since the given instant, in the order received. */
  listForEvent(eventId: string, createdSince: Date): Promise<GameChangeOutcome[]>;
  /** The stakes made in game on these bets, in the order received. */
  listForBets(betIds: readonly string[]): Promise<GameChangeOutcome[]>;
  /** The changes made in game about these PvP outings (their creation included) and duels, in the order received. */
  listForPvp(eventIds: readonly string[], duelIds: readonly string[]): Promise<GameChangeOutcome[]>;
  /** The quests published in game among these, then what was refused since the instant, in the order received. */
  listForMissions(missionIds: readonly string[], createdSince: Date): Promise<GameChangeOutcome[]>;
}

/** When the latest copy of some data, read in game, was imported ("roster"). */
export interface SyncMarkRepository {
  find(kind: string): Promise<Date | undefined>;
  save(kind: string, capturedAt: Date): Promise<void>;
}

export interface BetRepository {
  create(bet: NewBet, createdBy: string, createdAt: Date): Promise<string>;
  /** Undefined when the id is unknown or malformed. */
  findById(betId: string): Promise<Bet | undefined>;
  /** The latest closing first. */
  listRecent(limit: number): Promise<Bet[]>;
  setDiscordMessage(betId: string, message: DiscordMessage): Promise<void>;
  /** The bet ends: its winning choice, or none when it is cancelled. */
  end(betId: string, winningChoiceId: string | undefined, endedAt: Date): Promise<void>;
}

export interface StakeRepository {
  /** The bet's stakes, in the order they were placed. */
  listByBet(betId: string): Promise<Stake[]>;
  /** The stakes of these bets, in the order they were placed. */
  listByBets(betIds: readonly string[]): Promise<Stake[]>;
  /** Creates the member's stake on the bet, or moves it to this choice and amount, as placed at the instant. */
  save(stake: Pick<Stake, "betId" | "memberId" | "choiceId" | "amount">, placedAt: Date): Promise<void>;
  delete(betId: string, memberId: string): Promise<void>;
  /** Undefined when the id is unknown or malformed. */
  findById(stakeId: string): Promise<Stake | undefined>;
  /** Every stake of the member, on every bet. */
  listByMember(memberId: string): Promise<Stake[]>;
  /** What each stake of an ended bet brought back. */
  settle(stakes: readonly SettledStake[]): Promise<void>;
  /** The treasurer received the stake (or the debt it became). */
  markPaid(stakeId: string, treasurerId: string, at: Date): Promise<void>;
  /** The treasurer handed the member what the stake brought back. */
  markCollected(stakeId: string, treasurerId: string, at: Date): Promise<void>;
  /** Stakes the treasurer still has to deal with: not paid, or whose gain is not handed over yet. */
  listPending(): Promise<LedgerStake[]>;
  /** Stakes the treasurer validated, the latest validation first. */
  listValidated(limit: number): Promise<LedgerStake[]>;
  /** The stakes of every ended bet, with when it ended, for the rankings. */
  listRanked(): Promise<RankedStake[]>;
}

export interface MissionRepository {
  create(mission: NewMission, createdBy: string, createdAt: Date): Promise<string>;
  /** Undefined when the id is unknown or malformed. */
  findById(missionId: string): Promise<Mission | undefined>;
  /** The latest ending first. */
  listRecent(limit: number): Promise<Mission[]>;
  /** Every closed mission, for the hall of fame. */
  listClosed(): Promise<Mission[]>;
  close(missionId: string, closedBy: string, at: Date): Promise<void>;
  setDiscordMessage(missionId: string, message: DiscordMessage): Promise<void>;
}

/** A reading as an addon made it, for a character of the guild. */
export interface NewCounterReading {
  characterId: string;
  type: MissionType;
  value: number;
  readAt: Date;
}

export interface CounterReadingRepository {
  /** Keeps the readings not known yet; returns how many were new. */
  add(readings: readonly NewCounterReading[], sentBy: string): Promise<number>;
  /** The readings of this counter up to the instant, for the characters linked to a member. */
  listUntil(type: MissionType, until: Date): Promise<CounterReading[]>;
}

/** A character's profession as the website keeps it (P14), with who plays the character. */
export interface ArtisanProfession {
  characterId: string;
  /** "Prénom Nom". */
  characterName: string;
  characterClass: string;
  memberId: string | undefined;
  professionId: number;
  name: string;
  level: number;
  maxLevel: number;
  readAt: Date;
  /** Undefined while the profession's window was never opened in game. */
  recipesReadAt: Date | undefined;
}

export interface KnownRecipe {
  characterId: string;
  professionId: number;
  recipeId: number;
}

export interface ProfessionRepository {
  /**
   * Keeps the profession's level when read later than the known one, and its recipes when read later than the known
   * ones; returns whether anything changed.
   */
  save(characterId: string, reading: ProfessionReading, sentBy: string): Promise<boolean>;
  /** The guild's characters' professions, the guild's characters only. */
  listAll(): Promise<ArtisanProfession[]>;
  listRecipes(): Promise<(Recipe & { professionId: number })[]>;
  listKnown(): Promise<KnownRecipe[]>;
}

/** A player of Le Dé Pipé's games: their character, and the member who plays it, shown by their main character. */
export interface GamePlayer {
  characterId: string;
  /** "Prénom Nom". */
  name: string;
  characterClass: string;
  memberId: string | undefined;
  memberName: string | undefined;
  memberClass: string | undefined;
}

/** A game of Le Dé Pipé as the website keeps it: a deathroll or a Chi Fou Mi. */
export interface PlayedGame {
  id: string;
  challenger: GamePlayer;
  challenged: GamePlayer;
  stake: number;
  acceptedAt: Date;
  endedAt: Date;
  loserCharacterId: string;
  betId: string | undefined;
  /** When the winner confirmed the payment; the loser owes the stake until then. */
  paidAt: Date | undefined;
}

/** A deathroll as the website keeps it (P15). */
export interface StoredDeathroll extends PlayedGame {
  start: number;
  rolls: { characterId: string; high: number; result: number }[];
}

export interface NewDeathroll {
  id: string;
  challengerId: string;
  challengedId: string;
  stake: number;
  start: number;
  acceptedAt: Date;
  endedAt: Date;
  loserId: string;
  betId: string | undefined;
  rolls: { characterId: string; high: number; result: number }[];
}

export interface DeathrollRepository {
  find(id: string): Promise<StoredDeathroll | undefined>;
  save(game: NewDeathroll, sentBy: string, recordedAt: Date): Promise<void>;
  /** Notes the payment confirmed; false when it was already. */
  markPaid(id: string, at: Date): Promise<boolean>;
  /** Every game, the latest first. */
  listAll(): Promise<StoredDeathroll[]>;
}

/** A Chi Fou Mi as the website keeps it. */
export interface StoredChifoumi extends PlayedGame {
  rounds: ChifoumiRound[];
}

export interface NewChifoumi {
  id: string;
  challengerId: string;
  challengedId: string;
  stake: number;
  acceptedAt: Date;
  endedAt: Date;
  loserId: string;
  betId: string | undefined;
  rounds: ChifoumiRound[];
}

export interface ChifoumiRepository {
  find(id: string): Promise<StoredChifoumi | undefined>;
  save(game: NewChifoumi, sentBy: string, recordedAt: Date): Promise<void>;
  /** Notes the payment confirmed; false when it was already. */
  markPaid(id: string, at: Date): Promise<boolean>;
  /** Every game, the latest first. */
  listAll(): Promise<StoredChifoumi[]>;
}

/** A painting of the Hall of Fame as the website keeps it. */
export interface StoredExploit extends ExploitProposal {
  id: string;
  proposedBy: string;
  proposedAt: Date;
  status: ExploitStatus;
  chapterId: string | undefined;
  rarity: ExploitRarity | undefined;
  mvpId: string | undefined;
  mvpWhy: string;
  loot: string;
  /** Why an officer refused it. */
  refusal: string | undefined;
}

export interface LegendChapter {
  id: string;
  title: string;
  period: string;
  createdAt: Date;
}

export interface LegendComment {
  memberId: string;
  body: string;
  writtenAt: Date;
}

export interface LegendRepository {
  createChapter(chapter: { title: string; period: string }, createdBy: string, at: Date): Promise<string>;
  /** The chapters, the first created first. */
  listChapters(): Promise<LegendChapter[]>;
  propose(proposal: ExploitProposal, images: readonly ExploitImage[], proposedBy: string, at: Date): Promise<string>;
  find(id: string): Promise<StoredExploit | undefined>;
  /** Every exploit, by the day and hour it happened. */
  list(): Promise<StoredExploit[]>;
  /** Publishes a proposal; false when it was not waiting any more. */
  publish(id: string, placement: ExploitPlacement, reviewedBy: string, at: Date): Promise<boolean>;
  /** Refuses a proposal; false when it was not waiting any more. */
  refuse(id: string, reason: string, reviewedBy: string, at: Date): Promise<boolean>;
  /** The captures of these exploits, by their place. */
  listImages(exploitIds: readonly string[]): Promise<{ id: string; exploitId: string; position: number }[]>;
  findImage(id: string): Promise<{ exploitId: string; contentType: string; bytes: Uint8Array } | undefined>;
  setPresence(exploitId: string, memberId: string, present: boolean, at: Date): Promise<void>;
  /** « J'y étais », for every exploit. */
  listPresences(): Promise<{ exploitId: string; memberId: string }[]>;
  /** The members present at these raid nights, by their characters in the raids' records. */
  listRaidPresences(eventIds: readonly string[]): Promise<{ eventId: string; memberId: string }[]>;
  addComment(exploitId: string, memberId: string, body: string, at: Date): Promise<void>;
  /** The memories left under the exploit, the oldest first. */
  listComments(exploitId: string): Promise<LegendComment[]>;
}

export interface MissionRewardRepository {
  save(missionId: string, rewards: readonly MissionReward[]): Promise<void>;
  /** The rewards of these missions, by mission then place. */
  listForMissions(missionIds: readonly string[]): Promise<MissionRewardRecord[]>;
  /** The treasurer handed the reward over. */
  markPaid(missionId: string, rank: number, treasurerId: string, at: Date): Promise<void>;
}

/** A title's holder for a week, with what the website shows of them. */
export interface TitleHolder {
  week: string;
  titleId: string;
  memberId: string;
  memberName: string;
  memberClass: string | undefined;
  discordId: string;
  /** None for a title an officer gave. */
  score: number | undefined;
}

export interface TitleRepository {
  saveWeek(week: string, awards: readonly TitleAward[], awardedAt: Date): Promise<void>;
  /** An officer gives the title to the member for the week, in place of its holder if any. */
  give(week: string, titleId: string, memberId: string, givenAt: Date): Promise<void>;
  /** The holders of the latest weeks, the latest week first. */
  listLatestWeeks(weeks: number): Promise<TitleHolder[]>;
  /** The titles held since the week (all of them without one). */
  listHeld(sinceWeek: string | undefined): Promise<HeldTitle[]>;
}

/** The titles officers make by hand (domain/customTitles.ts). */
export interface CustomTitleRepository {
  create(title: NewCustomTitle, reason: string, givenAt: Date): Promise<void>;
  /** The titles held now, the latest given first. */
  listHeld(): Promise<CustomTitle[]>;
  /** The title held of this id; undefined when it ended or the id is unknown. */
  findHeld(id: string): Promise<CustomTitle | undefined>;
  end(id: string, at: Date): Promise<void>;
  /** Ends the titles given until the reset, and returns them. */
  endUntilReset(at: Date): Promise<CustomTitle[]>;
}

export interface Season {
  number: number;
  startedAt: Date;
}

export interface SeasonRepository {
  /** The latest season started, if any. */
  current(): Promise<Season | undefined>;
  /** Starts the next season and returns it. */
  start(startedBy: string, at: Date): Promise<Season>;
}

/** A movement of the guild's cash, as recorded: its amount signed. */
export interface CashRecord {
  kind: CashMovementKind;
  amount: number;
  label: string;
  reason: string;
  recordedBy: string;
  betId: string | undefined;
  memberId: string | undefined;
  /** The mission whose reward was handed over. */
  missionId?: string;
}

export interface CashRepository {
  record(movement: CashRecord, occurredAt: Date): Promise<void>;
  /** Every movement, the latest first. */
  listAll(): Promise<CashMovement[]>;
}

/** A companion's record of a boss killed, as kept (VXV-COMBAT text). */
export interface StoredBossFight {
  id: string;
  encounterId: number;
  endedAt: Date;
  content: string;
  totalHealing: number;
}

export interface BossFightRepository {
  /** The records of this boss that ended between the instants. */
  listEndedBetween(encounterId: number, from: Date, to: Date): Promise<StoredBossFight[]>;
  /** The records that ended since the instant (all without one), the oldest first. */
  listEndedSince(since: Date | undefined): Promise<StoredBossFight[]>;
  /** Keeps a record, in place of a less complete one of the same fight when replacing names it. */
  save(fight: {
    encounterId: number;
    endedAt: Date;
    content: string;
    totalHealing: number;
    sentBy: string;
    receivedAt: Date;
    replacing: string | undefined;
  }): Promise<void>;
}

export interface DuelRepository {
  create(challengerId: string, duel: NewDuel, createdAt: Date): Promise<string>;
  /** Undefined when the id is unknown or malformed. */
  findById(duelId: string): Promise<Duel | undefined>;
  /** The duel the bet is about, if any. */
  findByBet(betId: string): Promise<Duel | undefined>;
  /** Every duel, the latest scheduled first. */
  listAll(): Promise<Duel[]>;
  /** The opponent's answer; an accepted duel gets its bet. */
  answer(duelId: string, accepted: boolean, at: Date, betId: string | undefined): Promise<void>;
  recordWinner(duelId: string, winnerId: string, at: Date): Promise<void>;
  cancel(duelId: string, at: Date): Promise<void>;
  setDiscordMessage(duelId: string, message: DiscordMessage): Promise<void>;
}

export interface Repositories {
  members: MemberRepository;
  sessions: SessionRepository;
  companion: CompanionRepository;
  characters: CharacterRepository;
  journal: JournalRepository;
  raids: RaidRepository;
  events: EventRepository;
  raidSeries: RaidSeriesRepository;
  availabilities: AvailabilityRepository;
  signups: SignupRepository;
  bossLoot: BossLootRepository;
  items: ItemRepository;
  scheduler: SchedulerRepository;
  lootHistory: LootHistoryRepository;
  softReserves: SoftReserveRepository;
  exclusions: ExclusionRepository;
  raidRecords: RaidRecordRepository;
  raidLogs: RaidLogRepository;
  syncMarks: SyncMarkRepository;
  gameChanges: GameChangeRepository;
  bets: BetRepository;
  stakes: StakeRepository;
  cash: CashRepository;
  seasons: SeasonRepository;
  missions: MissionRepository;
  counterReadings: CounterReadingRepository;
  missionRewards: MissionRewardRepository;
  professions: ProfessionRepository;
  deathrolls: DeathrollRepository;
  chifoumis: ChifoumiRepository;
  legend: LegendRepository;
  titles: TitleRepository;
  customTitles: CustomTitleRepository;
  bossFights: BossFightRepository;
  duels: DuelRepository;
}

/** Runs work atomically: every repository call inside shares one transaction. */
export interface UnitOfWork {
  run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T>;
}

export type Clock = () => Date;
