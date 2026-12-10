import type { PGliteInterface } from "@vxv/database/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createUnitOfWork } from "../infrastructure/postgres/unitOfWork.ts";
import type { SqlClient } from "../infrastructure/sql.ts";
import { createRaidWithLoot } from "../test/fixtures.ts";
import { createTestDatabase } from "../testing.ts";
import { createItems } from "./items.ts";

describe("items", () => {
  let database: PGliteInterface;
  let sql: SqlClient;
  let items: ReturnType<typeof createItems>;

  beforeEach(async () => {
    ({ database, sql } = await createTestDatabase());
    items = createItems({ unitOfWork: createUnitOfWork(sql) });
    await createRaidWithLoot(sql);
  });

  afterEach(async () => {
    await database.close();
  });

  it("gives an item's tooltip as the raid files have it: name, icon, quality and lines", async () => {
    const lines = [{ text: "Lié quand ramassé" }, { text: "Équipé : +20 à la puissance d'attaque.", tone: "green" }];
    await sql.query("update items set icon = 'inv_misc_head_dragon_01', quality = 4, tooltip = $1 where id = 20", [
      JSON.stringify(lines),
    ]);
    expect(await items.tooltip(20)).toEqual({
      name: "Tête d'Onyxia",
      icon: "inv_misc_head_dragon_01",
      quality: 4,
      lines,
    });
  });

  it("gives an item not fetched yet with its name alone, and nothing for an item the raids do not drop", async () => {
    expect(await items.tooltip(21)).toEqual({ name: "Sac en peau", icon: undefined, quality: undefined, lines: [] });
    expect(await items.tooltip(99)).toBeUndefined();
  });
});
