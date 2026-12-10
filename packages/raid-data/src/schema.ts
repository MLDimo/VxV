import { z } from "zod";

const positiveId = z.number().int().positive();
const label = z.string().trim().min(1);

/** How the game colours a line of an item's tooltip: white unless said otherwise. */
export const TOOLTIP_TONES = ["yellow", "green", "grey"] as const;

const tooltipLineSchema = z.strictObject({
  text: label,
  /** Shown on the right of the same line, as the game does for a slot and its armour type. */
  right: label.optional(),
  tone: z.enum(TOOLTIP_TONES).optional(),
});

/** The game's item qualities, from poor (0) to heirloom (7). */
const MAX_QUALITY = 7;

/**
 * An item, with what the website shows of it as the game does once known: its icon (file name of the game's icon, as
 * Wowhead names it), its quality and the lines of its tooltip under its name.
 */
const itemSchema = z.strictObject({
  itemId: positiveId,
  name: label,
  icon: z
    .string()
    .regex(/^[a-z0-9_]+$/)
    .optional(),
  quality: z.number().int().min(0).max(MAX_QUALITY).optional(),
  tooltip: z.array(tooltipLineSchema).optional(),
});

const bossSchema = z.strictObject({
  encounterId: positiveId,
  name: label,
  loot: z.array(itemSchema),
});

/**
 * Content of one data/raids/<id>.json file. Bosses are listed in their usual kill order. A raid announced before its
 * opening is named only (owner's decision of 30 November): its instance and bosses come once read in game. A boss's
 * loot may be empty until known (owner's decision of 9 December): no soft reserve on it until then.
 */
export const raidFileSchema = z.strictObject({
  name: label,
  instanceId: positiveId.optional(),
  bosses: z.array(bossSchema),
});

export type Item = z.infer<typeof itemSchema>;
export type TooltipLine = z.infer<typeof tooltipLineSchema>;
export type Boss = z.infer<typeof bossSchema>;
export type RaidFile = z.infer<typeof raidFileSchema>;

/** A validated raid. Its id is the file name without extension (single source of truth). */
export interface Raid extends RaidFile {
  id: string;
}
