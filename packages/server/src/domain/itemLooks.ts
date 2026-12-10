/** How the game colours a line of an item's tooltip: white unless said otherwise. */
export type TooltipTone = "yellow" | "green" | "grey";

/** A line of an item's tooltip under its name; right is shown on the same line, as the game does for a slot's type. */
export interface TooltipLine {
  text: string;
  right?: string;
  tone?: TooltipTone;
}

/**
 * What the website shows of an item next to its name, as the game does: its icon (the game's icon file name) and its
 * quality (0 poor to 7 heirloom). Unknown until the raid files have them.
 */
export interface ItemLook {
  icon: string | undefined;
  quality: number | undefined;
}

/** An item's tooltip: its name in its quality's colour next to its icon, then its lines. */
export interface ItemTooltip extends ItemLook {
  name: string;
  lines: TooltipLine[];
}
