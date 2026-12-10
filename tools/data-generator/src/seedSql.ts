import type { Raid } from "@vxv/raid-data";
import type { OutputFile } from "./outputFile.ts";

export const SEED_SQL_PATH = "dist/generated/database/raid-data.sql";

function text(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function integer(value: number): string {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${value} is not an integer`);
  }
  return String(value);
}

/** A value that may be missing from the raid files: null then. */
function optional<T>(value: T | undefined, render: (value: T) => string): string {
  return value === undefined ? "null" : render(value);
}

function rows(values: readonly string[][]): string {
  return values.map((row) => `(${row.join(", ")})`).join(",\n  ");
}

/** An insert of these rows, or nothing without any. */
function insert(into: string, values: readonly string[][], conflict: string): string[] {
  return values.length === 0 ? [] : [`insert into ${into} values\n  ${rows(values)}${conflict};`];
}

function syncStatements(raids: readonly Raid[]): string[] {
  const raidIds = raids.map((raid) => text(raid.id)).join(", ");
  const bosses = raids.flatMap((raid) => raid.bosses.map((boss, index) => ({ raid, boss, position: index + 1 })));
  const items = new Map(bosses.flatMap(({ boss }) => boss.loot.map((item) => [item.itemId, item] as const)));
  const loot = bosses.flatMap(({ boss }) => boss.loot.map((item) => [integer(boss.encounterId), integer(item.itemId)]));
  const kept = bosses.map(({ boss }) => integer(boss.encounterId));

  return [
    ...insert(
      "raids (id, name, instance_id)",
      raids.map((raid) => [text(raid.id), text(raid.name), optional(raid.instanceId, integer)]),
      "\non conflict (id) do update set name = excluded.name, instance_id = excluded.instance_id",
    ),
    ...insert(
      "items (id, name, icon, quality, tooltip)",
      [...items.values()].map((item) => [
        integer(item.itemId),
        text(item.name),
        optional(item.icon, text),
        optional(item.quality, integer),
        optional(item.tooltip, (lines) => `${text(JSON.stringify(lines))}::jsonb`),
      ]),
      "\non conflict (id) do update set name = excluded.name, icon = excluded.icon, quality = excluded.quality," +
        " tooltip = excluded.tooltip",
    ),
    `delete from bosses where raid_id in (${raidIds})${kept.length === 0 ? "" : ` and encounter_id not in (${kept.join(", ")})`};`,
    ...insert(
      "bosses (encounter_id, raid_id, name, position)",
      bosses.map(({ raid, boss, position }) => [
        integer(boss.encounterId),
        text(raid.id),
        text(boss.name),
        integer(position),
      ]),
      "\non conflict (encounter_id) do update set raid_id = excluded.raid_id, name = excluded.name, position = excluded.position",
    ),
    `delete from boss_loot where encounter_id in (select encounter_id from bosses where raid_id in (${raidIds}));`,
    ...insert("boss_loot (encounter_id, item_id)", loot, ""),
  ];
}

/**
 * Idempotent script that aligns the database with the raid files, in one transaction.
 * Raids missing from the files are left untouched; a boss that already has recorded loots
 * cannot be removed (foreign key), which protects the history.
 */
export function renderSeedSql(raids: readonly Raid[]): OutputFile {
  const statements = raids.length > 0 ? syncStatements(raids) : [];
  const content = [
    "-- Generated from data/raids by @vxv/data-generator. Do not edit.",
    "begin;",
    ...statements,
    "commit;",
    "",
  ].join("\n");
  return { path: SEED_SQL_PATH, content };
}
