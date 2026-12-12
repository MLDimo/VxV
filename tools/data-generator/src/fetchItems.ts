import { access, mkdir, writeFile } from "node:fs/promises";
import { loadRaids, RAIDS_DIRECTORY, type Item, type Raid } from "@vxv/raid-data";
import { parseWowheadTooltip } from "./wowheadTooltip.ts";

/**
 * Gives each item of data/raids what the website shows of it as the game does, from Wowhead's French tooltips: its
 * icon (copied to the website), its quality and its tooltip's lines. The names stay those of the raid files, read in
 * the game's client. Only items without an icon are asked for, every item with --refresh.
 * Usage: npm run fetch-items -w @vxv/data-generator [-- --refresh]
 */

const ICONS_DIRECTORY = new URL("../../../apps/web/public/images/objets/", import.meta.url);

/** What Wowhead says of an item: its icon is null while it has not seen it. */
interface WowheadTooltip {
  icon?: string | null;
  quality?: number | null;
  tooltip?: string | null;
}

async function fetchTooltip(itemId: number): Promise<WowheadTooltip | undefined> {
  const response = await fetch(`https://nether.wowhead.com/forever/tooltip/item/${String(itemId)}?locale=2`);
  return response.ok ? ((await response.json()) as WowheadTooltip) : undefined;
}

async function exists(file: URL): Promise<boolean> {
  return access(file).then(
    () => true,
    () => false,
  );
}

async function copyIcon(icon: string): Promise<void> {
  const file = new URL(`${icon}.jpg`, ICONS_DIRECTORY);
  if (await exists(file)) {
    return;
  }
  const response = await fetch(`https://wow.zamimg.com/images/wow/icons/medium/${icon}.jpg`);
  if (!response.ok) {
    throw new Error(`icon ${icon}: HTTP ${String(response.status)}`);
  }
  await writeFile(file, Buffer.from(await response.arrayBuffer()));
}

async function withLook(item: Item): Promise<Item> {
  const found = await fetchTooltip(item.itemId);
  if (typeof found?.icon !== "string" || typeof found.quality !== "number" || typeof found.tooltip !== "string") {
    console.warn(`${String(item.itemId)} ${item.name}: unknown to Wowhead, left as it is`);
    return item;
  }
  const icon = found.icon.toLowerCase();
  await copyIcon(icon);
  return {
    itemId: item.itemId,
    name: item.name,
    icon,
    quality: found.quality,
    tooltip: parseWowheadTooltip(found.tooltip),
  };
}

const refresh = process.argv.includes("--refresh");
await mkdir(ICONS_DIRECTORY, { recursive: true });
for (const { id, ...file } of await loadRaids()) {
  const bosses: Raid["bosses"] = [];
  // One request after the other: a few hundred items at most, without hammering Wowhead.
  for (const boss of file.bosses) {
    const loot: Item[] = [];
    for (const item of boss.loot) {
      loot.push(refresh || item.icon === undefined ? await withLook(item) : item);
    }
    bosses.push({ ...boss, loot });
  }
  await writeFile(new URL(`${id}.json`, RAIDS_DIRECTORY), `${JSON.stringify({ ...file, bosses }, null, 2)}\n`);
  console.log(`${id}: ${String(bosses.reduce((count, boss) => count + boss.loot.length, 0))} item(s)`);
}
