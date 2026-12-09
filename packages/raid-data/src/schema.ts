import { z } from "zod";

const positiveId = z.number().int().positive();
const label = z.string().trim().min(1);

const itemSchema = z.strictObject({
  itemId: positiveId,
  name: label,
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
export type Boss = z.infer<typeof bossSchema>;
export type RaidFile = z.infer<typeof raidFileSchema>;

/** A validated raid. Its id is the file name without extension (single source of truth). */
export interface Raid extends RaidFile {
  id: string;
}
