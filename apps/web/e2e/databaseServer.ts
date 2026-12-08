import { writeFile } from "node:fs/promises";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { renderSeedSql } from "@vxv/data-generator/seedSql";
import { createMigratedPGlite } from "@vxv/database/testing";
import { loadRaids } from "@vxv/raid-data";
import {
  createDiscordBetAnnouncer,
  createDiscordMissionAnnouncer,
  createDiscordRaidAnnouncer,
  createDiscordTitleAnnouncer,
  createDiscordDeathrollAnnouncer,
  createDiscordDuelAnnouncer,
} from "@vxv/bot";
import { createApplication, createDiscordEventChannels, createDiscordGuild } from "@vxv/server";
import { sqlClientFromPGlite } from "@vxv/server/testing";
import {
  DATABASE_PORT,
  DISCORD_ROLES,
  LOCKED_EVENT_ROLE,
  RAIDER_ROLE,
  SEED_FILE,
  SEED_ROSTER,
  WEB_ENVIRONMENT,
  type E2ESeed,
} from "./environment";

/**
 * PostgreSQL for the end-to-end tests: a migrated PGlite reachable over the network, holding the real raid data.
 * Everything else is prepared through the real use cases, then described in the seed file for the tests.
 */
const MAX_CONNECTIONS = 10;

const database = await createMigratedPGlite();
await database.exec(renderSeedSql(await loadRaids(new URL("./raids/", import.meta.url))).content);
const rest = { token: WEB_ENVIRONMENT.DISCORD_BOT_TOKEN, apiUrl: WEB_ENVIRONMENT.DISCORD_API_URL };
const guild = createDiscordGuild({ ...rest, guildId: WEB_ENVIRONMENT.DISCORD_GUILD_ID });
const app = createApplication({
  sql: sqlClientFromPGlite(database),
  discordRoles: DISCORD_ROLES,
  guild,
  announcer: createDiscordRaidAnnouncer({
    ...rest,
    channelId: WEB_ENVIRONMENT.DISCORD_RAID_CHANNEL_ID,
    pvpChannelId: WEB_ENVIRONMENT.DISCORD_PVP_CHANNEL_ID,
    siteUrl: WEB_ENVIRONMENT.SITE_URL,
  }),
  eventChannels: createDiscordEventChannels({
    ...rest,
    guildId: WEB_ENVIRONMENT.DISCORD_GUILD_ID,
    raidChannelId: WEB_ENVIRONMENT.DISCORD_RAID_CHANNEL_ID,
  }),
  betAnnouncer: createDiscordBetAnnouncer({
    ...rest,
    channelId: WEB_ENVIRONMENT.DISCORD_BETS_CHANNEL_ID,
    siteUrl: WEB_ENVIRONMENT.SITE_URL,
  }),
  missionAnnouncer: createDiscordMissionAnnouncer({
    ...rest,
    channelId: WEB_ENVIRONMENT.DISCORD_MISSIONS_CHANNEL_ID,
    siteUrl: WEB_ENVIRONMENT.SITE_URL,
  }),
  titleAnnouncer: createDiscordTitleAnnouncer({
    ...rest,
    channelId: WEB_ENVIRONMENT.DISCORD_TITLES_CHANNEL_ID,
    siteUrl: WEB_ENVIRONMENT.SITE_URL,
  }),
  duelAnnouncer: createDiscordDuelAnnouncer({
    ...rest,
    channelId: WEB_ENVIRONMENT.DISCORD_DUELS_CHANNEL_ID,
    siteUrl: WEB_ENVIRONMENT.SITE_URL,
  }),
  deathrollAnnouncer: createDiscordDeathrollAnnouncer({
    ...rest,
    channelId: WEB_ENVIRONMENT.DISCORD_DEATHROLLS_CHANNEL_ID,
    siteUrl: WEB_ENVIRONMENT.SITE_URL,
  }),
});

const signIn = (discordId: string, discordName: string, ...roles: (keyof typeof DISCORD_ROLES)[]) =>
  app.auth.signIn(
    { discordId, discordName },
    roles.map((role) => DISCORD_ROLES[role]),
  );
// Roles are cumulative: the test officer is also treasurer.
const officer = await signIn("100", "Officier Test", "officer", "treasurer");
const member = await signIn("200", "Membre Test", "confirmed");
const newcomer = await signIn("300", "Nouveau Membre");
const leavingMember = await signIn("400", "Membre Sortant");
const lockedMember = await signIn("500", "Membre Verrouillé");
const discordMember = await signIn("600", "Membre Discord");
const priest = await signIn("800", "Membre Prêtre");

await app.roster.importRoster(officer.member, ["VXV-ROSTER-1", ...SEED_ROSTER].join("\n"), "Liste de départ des tests");
async function seedCharacter(firstName: string) {
  const character = (await app.characters.listAvailable()).find((candidate) => candidate.firstName === firstName);
  if (character === undefined) {
    throw new Error(`${firstName} is missing from the seed roster`);
  }
  return character;
}
const cielGris = await seedCharacter("Ciel");
const duneSable = await seedCharacter("Dune");
await app.characters.link(officer.member, cielGris.id, true);
await app.characters.link(lockedMember.member, duneSable.id, true);
// Discord gives @everyone the server's id: the events of the tests are open to everybody, but one.
const EVERYBODY = WEB_ENVIRONMENT.DISCORD_GUILD_ID;
// The officer holds the raiders' role, which the tests give the member whose main is Dune Sable.
await guild.addRole(officer.member.discordId, RAIDER_ROLE);
// The locked event has its role, which its player holds: it starts in a few minutes, and a raid for everybody that a
// test plans after it would otherwise open only the next day.
await guild.addRole(lockedMember.member.discordId, LOCKED_EVENT_ROLE);
const roleChoices = await app.events.listRoleChoices();
const raiderRoleId = roleChoices.find((role) => role.name === RAIDER_ROLE)?.id ?? "";
const lockedRoleId = roleChoices.find((role) => role.name === LOCKED_EVENT_ROLE)?.id ?? "";
/**
 * The tests' events open at once, each as if it were its role's next raid: the rule that only the next one is open
 * is tested with the raid calendar.
 */
async function createOpenEvent(...plan: Parameters<typeof app.events.createEvent>): Promise<string> {
  const eventId = await app.events.createEvent(...plan);
  await database.query("update events set opens_at = now() where id = $1", [eventId]);
  return eventId;
}
const signupEventId = await createOpenEvent(
  officer.member,
  {
    startsAt: new Date("2031-01-15T20:00:00Z"),
    raidIds: ["salle-des-thanes"],
    softReservesPerPlayer: 1,
    roleId: EVERYBODY,
  },
  "Événement des tests d'inscription",
);

const softReserveEventId = await createOpenEvent(
  officer.member,
  {
    startsAt: new Date("2031-01-22T20:00:00Z"),
    raidIds: ["salle-des-thanes"],
    softReservesPerPlayer: 1,
    roleId: EVERYBODY,
  },
  "Événement des tests de SR",
);
await app.signups.signUp(officer.member, softReserveEventId, {
  characterId: cielGris.id,
  role: "tank",
  spec: "Protection",
  status: "present",
});

const LOCKED_EVENT_DELAY_MS = 10 * 60 * 1000;
const lockedEventId = await createOpenEvent(
  officer.member,
  {
    startsAt: new Date(Date.now() + LOCKED_EVENT_DELAY_MS),
    raidIds: ["salle-des-thanes"],
    softReservesPerPlayer: 1,
    roleId: lockedRoleId,
  },
  "Événement verrouillé des tests",
);
await app.signups.signUp(lockedMember.member, lockedEventId, {
  characterId: duneSable.id,
  role: "dps",
  spec: "Précision",
  status: "present",
});
const BRASSARDS = 271096;
await app.softReserves.override(
  officer.member,
  lockedEventId,
  duneSable.id,
  [String(BRASSARDS)],
  "SR de départ des tests",
);

const reservedEventId = await createOpenEvent(
  officer.member,
  {
    startsAt: new Date("2031-01-29T20:00:00Z"),
    raidIds: ["salle-des-thanes"],
    softReservesPerPlayer: 1,
    roleId: raiderRoleId,
  },
  "Événement des tests de rôle",
);

const historyEventId = await createOpenEvent(
  officer.member,
  {
    startsAt: new Date("2031-02-05T20:00:00Z"),
    raidIds: ["salle-des-thanes"],
    softReservesPerPlayer: 1,
    roleId: EVERYBODY,
  },
  "Événement des tests d'historique",
);
await app.signups.signUp(lockedMember.member, historyEventId, {
  characterId: duneSable.id,
  role: "dps",
  spec: "Précision",
  status: "present",
});
const BOTTINES = 270229;
const PILLAGE = 3494;
const JAMBIERES = 270260;
const DURGEN = 3496;
await app.softReserves.setMine(lockedMember.member, historyEventId, [String(BOTTINES)]);
/** The log the addon exports after a raid (VXV-LOG-3), imported as an officer would. */
const importRaidLog = (eventId: string, lines: readonly string[], reason: string) =>
  app.raidLogs.importLog(officer.member, eventId, ["VXV-LOG-3", `R;${eventId};;`, ...lines].join("\n"), reason);
const RAID_NIGHT = Date.UTC(2031, 1, 5, 21) / 1000;
await importRaidLog(
  historyEventId,
  [
    `L;${String(PILLAGE)};${String(BOTTINES)};Dune Sable;soft_reserve;${String(RAID_NIGHT)}`,
    `L;${String(DURGEN)};${String(JAMBIERES)};Ciel Gris;free_roll;${String(RAID_NIGHT + 60)}`,
  ],
  "Raid des tests d'historique",
);

// SR+: Dune Sable reserved the Jambières at an earlier raid, was present and did not get them.
const createThanesEvent = (startsAt: string, reason: string) =>
  createOpenEvent(
    officer.member,
    { startsAt: new Date(startsAt), raidIds: ["salle-des-thanes"], softReservesPerPlayer: 1, roleId: EVERYBODY },
    reason,
  );
const reserveJambieres = async (eventId: string) => {
  await app.signups.signUp(lockedMember.member, eventId, {
    characterId: duneSable.id,
    role: "dps",
    spec: "Précision",
    status: "present",
  });
  await app.softReserves.setMine(lockedMember.member, eventId, [String(JAMBIERES)]);
};
const bonusPastEventId = await createThanesEvent("2031-03-05T20:00:00Z", "Raid précédent des tests de SR+");
await reserveJambieres(bonusPastEventId);
// The Brassards given to Ciel Gris at that raid are the loot the correction tests correct.
const FALDRIM = 3493;
const PAST_RAID_NIGHT = Date.UTC(2031, 2, 5, 21) / 1000;
await importRaidLog(
  bonusPastEventId,
  ["P;Dune Sable", `L;${String(FALDRIM)};${String(BRASSARDS)};Ciel Gris;free_roll;${String(PAST_RAID_NIGHT)}`],
  "Raid précédent des tests de SR+",
);
const bonusEventId = await createThanesEvent("2031-03-12T20:00:00Z", "Événement des tests de SR+");
await reserveJambieres(bonusEventId);
const raidLogEventId = await createThanesEvent("2031-04-02T20:00:00Z", "Événement des tests du journal de raid");
const companionEventId = await createThanesEvent("2031-04-09T20:00:00Z", "Événement des tests du compagnon");

// A mission that ends a few seconds after the seed, long before the tests start: Ciel Gris won 15 honorable kills.
const MISSION_LENGTH_MS = 3000;
const missionStart = new Date();
const endedMissionId = await app.missions.create(
  officer.member,
  {
    type: "honorableKills",
    title: "Le Chasseur de têtes",
    reward: 1000,
    startsAt: missionStart,
    endsAt: new Date(missionStart.getTime() + MISSION_LENGTH_MS),
  },
  "Quête des tests de récompenses",
);
await app.missions.recordReadings(officer.member, [
  { name: "Ciel Gris", type: "honorableKills", value: 10, at: new Date(missionStart.getTime() - 1000) },
  { name: "Ciel Gris", type: "honorableKills", value: 25, at: new Date(missionStart.getTime() + 1000) },
]);

// What the game says of La salle des Thanes' items, as a member's addon sends it through the companion: the bracers
// are cloth, the fang a dagger, the boots mail and the leggings leather. A priest wears the first two only.
await app.companionUploads.receive(officer.member, {
  roster: undefined,
  raidLogs: [],
  characters: [],
  changes: [],
  counters: [],
  texts: {
    objets: [
      [
        "VXV-OBJETS-1",
        `I;${String(BRASSARDS)};4;1;INVTYPE_WRIST`,
        "I;271095;2;15;INVTYPE_WEAPON",
        `I;${String(BOTTINES)};4;3;INVTYPE_FEET`,
        `I;${String(JAMBIERES)};4;2;INVTYPE_LEGS`,
      ].join("\n"),
    ],
  },
});
const fleurLunaire = await seedCharacter("Fleur");
await app.characters.link(priest.member, fleurLunaire.id, true);
await app.signups.signUp(priest.member, softReserveEventId, {
  characterId: fleurLunaire.id,
  role: "healer",
  spec: "Sacré",
  status: "present",
});
// The priest's previous night on La salle des Thanes, two days before: the fang reserved, to reuse.
const reuseEventId = await createOpenEvent(
  officer.member,
  {
    startsAt: new Date("2031-01-20T20:00:00Z"),
    raidIds: ["salle-des-thanes"],
    softReservesPerPlayer: 1,
    roleId: EVERYBODY,
  },
  "Événement des tests de réutilisation des SR",
);
await app.signups.signUp(priest.member, reuseEventId, {
  characterId: fleurLunaire.id,
  role: "healer",
  spec: "Sacré",
  status: "present",
});
await app.softReserves.setMine(priest.member, reuseEventId, ["271095"]);

const seed: E2ESeed = {
  sessions: {
    officer: officer.token,
    member: member.token,
    newcomer: newcomer.token,
    leavingMember: leavingMember.token,
    lockedMember: lockedMember.token,
    discordMember: discordMember.token,
    priest: priest.token,
  },
  signupEventId,
  reservedEventId,
  raiderRoleId,
  softReserveEventId,
  lockedEventId,
  historyEventId,
  bonusEventId,
  raidLogEventId,
  companionEventId,
  endedMissionId,
};
await writeFile(SEED_FILE, JSON.stringify(seed));

const server = new PGLiteSocketServer({
  db: database,
  host: "127.0.0.1",
  port: DATABASE_PORT,
  maxConnections: MAX_CONNECTIONS,
});
await server.start();
