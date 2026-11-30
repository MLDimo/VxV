import type { Repositories, UnitOfWork } from "../../application/ports.ts";
import type { SqlClient } from "../sql.ts";
import { availabilityRepository } from "./availabilities.ts";
import { betRepository, stakeRepository } from "./bets.ts";
import { bossFightRepository } from "./bossFights.ts";
import { bossLootRepository } from "./bossLoot.ts";
import { itemRepository } from "./items.ts";
import { schedulerRepository } from "./scheduler.ts";
import { cashRepository } from "./cash.ts";
import { characterRepository } from "./characters.ts";
import { companionRepository } from "./companion.ts";
import { customTitleRepository } from "./customTitles.ts";
import { eventRepository } from "./events.ts";
import { exclusionRepository } from "./exclusions.ts";
import { gameChangeRepository } from "./gameChanges.ts";
import { journalRepository } from "./journal.ts";
import { lootHistoryRepository } from "./lootHistory.ts";
import { memberRepository } from "./members.ts";
import { counterReadingRepository, missionRepository, missionRewardRepository } from "./missions.ts";
import { professionRepository } from "./professions.ts";
import { chifoumiRepository } from "./chifoumis.ts";
import { legendRepository } from "./legend.ts";
import { deathrollRepository } from "./deathrolls.ts";
import { duelRepository } from "./duels.ts";
import { raidLogRepository } from "./raidLogs.ts";
import { raidRecordRepository } from "./raidRecords.ts";
import { raidRepository } from "./raids.ts";
import { raidSeriesRepository } from "./raidSeries.ts";
import { seasonRepository } from "./seasons.ts";
import { sessionRepository } from "./sessions.ts";
import { signupRepository } from "./signups.ts";
import { softReserveRepository } from "./softReserves.ts";
import { syncMarkRepository } from "./syncMarks.ts";
import { titleRepository } from "./titles.ts";

function createRepositories(sql: SqlClient): Repositories {
  return {
    members: memberRepository(sql),
    sessions: sessionRepository(sql),
    companion: companionRepository(sql),
    characters: characterRepository(sql),
    journal: journalRepository(sql),
    raids: raidRepository(sql),
    events: eventRepository(sql),
    raidSeries: raidSeriesRepository(sql),
    availabilities: availabilityRepository(sql),
    signups: signupRepository(sql),
    bossLoot: bossLootRepository(sql),
    items: itemRepository(sql),
    scheduler: schedulerRepository(sql),
    lootHistory: lootHistoryRepository(sql),
    softReserves: softReserveRepository(sql),
    exclusions: exclusionRepository(sql),
    raidRecords: raidRecordRepository(sql),
    raidLogs: raidLogRepository(sql),
    syncMarks: syncMarkRepository(sql),
    gameChanges: gameChangeRepository(sql),
    bets: betRepository(sql),
    stakes: stakeRepository(sql),
    cash: cashRepository(sql),
    seasons: seasonRepository(sql),
    missions: missionRepository(sql),
    counterReadings: counterReadingRepository(sql),
    missionRewards: missionRewardRepository(sql),
    professions: professionRepository(sql),
    deathrolls: deathrollRepository(sql),
    chifoumis: chifoumiRepository(sql),
    legend: legendRepository(sql),
    titles: titleRepository(sql),
    customTitles: customTitleRepository(sql),
    bossFights: bossFightRepository(sql),
    duels: duelRepository(sql),
  };
}

export function createUnitOfWork(sql: SqlClient): UnitOfWork {
  return { run: (work) => sql.transaction((transaction) => work(createRepositories(transaction))) };
}
