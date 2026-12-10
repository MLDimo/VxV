import { parseItemKinds } from "../domain/itemKinds.ts";
import type { ItemTooltip } from "../domain/itemLooks.ts";
import type { UnitOfWork } from "./ports.ts";

/** The raids' items: what the game says of each as the members' addons read it, and their tooltips. */
export function createItems({ unitOfWork }: { unitOfWork: UnitOfWork }) {
  return {
    /**
     * Keeps what the game says of the raids' items (VXV-OBJETS texts): any member's addon reads the same, so an item
     * keeps its first reading, and items the raids do not drop are left aside. Returns how many items were new.
     */
    recordKindsFromGame(texts: readonly string[]): Promise<number> {
      const readings = texts.flatMap(parseItemKinds);
      return unitOfWork.run(({ items }) => items.saveKinds(readings));
    },

    /** An item's tooltip, shown to members as the game draws it; undefined for an item the raids do not drop. */
    tooltip(itemId: number): Promise<ItemTooltip | undefined> {
      return unitOfWork.run(({ items }) => items.tooltip(itemId));
    },
  };
}
