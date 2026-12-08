import type { Character } from "../domain/characters.ts";
import type { EventRole } from "../domain/eventRoles.ts";
import type { LootMethod } from "../domain/history.ts";
import type { Member, MemberRole } from "../domain/members.ts";
import { createDiscordEventChannels } from "../infrastructure/discord/eventChannels.ts";
import { createDiscordGuild } from "../infrastructure/discord/guild.ts";
import { characterRepository } from "../infrastructure/postgres/characters.ts";
import { eventRepository } from "../infrastructure/postgres/events.ts";
import { memberRepository } from "../infrastructure/postgres/members.ts";
import type { SqlClient } from "../infrastructure/sql.ts";

/** The guild's Discord server as the bot reaches it: the tests that read it stand in for Discord (createFakeDiscord). */
export const TEST_GUILD_ID = "guild";
export const testGuild = createDiscordGuild({ token: "token", guildId: TEST_GUILD_ID });
/** The raid channel of the tests, next to which the raid nights' own channels open. */
export const TEST_RAID_CHANNEL = "raids";
export const testEventChannels = createDiscordEventChannels({
  token: "token",
  guildId: TEST_GUILD_ID,
  raidChannelId: TEST_RAID_CHANNEL,
});

/** Saves a member as a Discord sign-in would, with this role and the others given. */
export function createMember(
  sql: SqlClient,
  role: MemberRole,
  name = `${role}-member`,
  others: readonly MemberRole[] = [],
): Promise<Member> {
  return memberRepository(sql).saveFromDiscord({ discordId: `discord-${name}`, discordName: name }, [role, ...others]);
}

/** Adds guild characters named "Prénom Nom" and returns them, one per name, in the given order. */
export async function createGuildCharacters<const Names extends readonly string[]>(
  sql: SqlClient,
  ...names: Names
): Promise<{ [Index in keyof Names]: Character }> {
  const repository = characterRepository(sql);
  await repository.add(
    names.map((name) => {
      const [firstName = "", lastName = ""] = name.split(" ");
      return { firstName, lastName, characterClass: "ROGUE" };
    }),
  );
  const all = await repository.listAll();
  return names.map((name) => {
    const character = all.find((candidate) => `${candidate.firstName} ${candidate.lastName}` === name);
    if (character === undefined) {
      throw new Error(`character ${name} was not created`);
    }
    return character;
  }) as { [Index in keyof Names]: Character };
}

/** Raids as the generated raid data would create them; ids are slugs, names are given. */
export async function createRaids(sql: SqlClient, raids: Record<string, string>): Promise<void> {
  let instanceId = 1;
  for (const [id, name] of Object.entries(raids)) {
    await sql.query("insert into raids (id, name, instance_id) values ($1, $2, $3)", [id, name, instanceId]);
    instanceId += 1;
  }
}

/** An event on the given raids, as an officer would create it. */
/** An event with one soft reserve per player, open to everybody unless reserved to a role. */
export function createEvent(
  sql: SqlClient,
  createdBy: Member,
  startsAt: Date,
  raidIds: string[],
  role?: EventRole,
): Promise<string> {
  return eventRepository(sql).create(
    { kind: "raid", title: undefined, startsAt, opensAt: new Date(0), raidIds, softReservesPerPlayer: 1, role },
    createdBy.id,
  );
}

/** Onyxia's lair with two bosses and their loot, as the generated raid data would create it. */
export async function createRaidWithLoot(sql: SqlClient): Promise<void> {
  await sql.query("insert into raids (id, name, instance_id) values ('onyxia', 'Onyxia', 249)");
  await sql.query(
    `insert into bosses (encounter_id, raid_id, name, position) values
       (1, 'onyxia', 'Gardienne', 1), (2, 'onyxia', 'Onyxia', 2)`,
  );
  await sql.query(
    `insert into items (id, name) values (10, 'Cape de la gardienne'), (20, 'Tête d''Onyxia'), (21, 'Sac en peau')`,
  );
  await sql.query("insert into boss_loot (encounter_id, item_id) values (1, 10), (2, 20), (2, 21)");
}

/** A loot already received by a character during an event. */
export async function recordLoot(
  sql: SqlClient,
  loot: {
    eventId: string;
    encounterId: number;
    itemId: number;
    characterId: string;
    method?: LootMethod;
    lootedAt?: Date;
  },
): Promise<void> {
  await sql.query(
    `insert into loots (event_id, encounter_id, item_id, character_id, method, looted_at)
     values ($1, $2, $3, $4, $5, coalesce($6, now()))`,
    [
      loot.eventId,
      loot.encounterId,
      loot.itemId,
      loot.characterId,
      loot.method ?? "soft_reserve",
      loot.lootedAt ?? null,
    ],
  );
}

/** Presence of a character at an event, as the addon records it from P6 on. */
export async function recordAttendance(sql: SqlClient, eventId: string, characterId: string): Promise<void> {
  await sql.query("insert into event_attendance (event_id, character_id) values ($1, $2)", [eventId, characterId]);
}
