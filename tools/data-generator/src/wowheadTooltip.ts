import type { TooltipLine } from "@vxv/raid-data";

type Tone = TooltipLine["tone"];

/** Wowhead's colour classes: "q" is the game's yellow, "q0" its grey, "q2" its green, any other quality white. */
function toneOfClass(classes: string): Tone | "white" | undefined {
  const quality = /(?:^|\s)q(\d*)(?:\s|$)/.exec(classes)?.[1];
  if (quality === undefined) {
    return undefined;
  }
  return ({ "": "yellow", "0": "grey", "2": "green" } as const)[quality] ?? "white";
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(text: string): string {
  return text.replace(/&(#\d+|[a-z]+);/gi, (entity, name: string) =>
    name.startsWith("#") ? String.fromCodePoint(Number(name.slice(1))) : (ENTITIES[name.toLowerCase()] ?? entity),
  );
}

/** Tags that end a line of the tooltip, as the game draws it. */
const LINE_BREAKS = new Set(["br", "table", "tr", "div"]);
/** Elements that may colour the text they hold. */
const COLOURING = new Set(["span", "a", "b"]);

const MONEY_UNITS = [
  ["moneygold", "po"],
  ["moneysilver", "pa"],
  ["moneycopper", "pc"],
] as const;

/** The sell price, as the game writes it under the tooltip; none without one. */
function sellPrice(html: string): TooltipLine | undefined {
  const price = /<div class="whtt-sellprice">([\s\S]*?)<\/div>/.exec(html)?.[1];
  if (price === undefined) {
    return undefined;
  }
  const amounts = MONEY_UNITS.flatMap(([money, unit]) => {
    const amount = new RegExp(`<span class="${money}">(\\d+)</span>`).exec(price)?.[1];
    return amount === undefined ? [] : [`${amount} ${unit}`];
  });
  return amounts.length === 0 ? undefined : { text: `Prix de vente : ${amounts.join(" ")}` };
}

/**
 * The lines of an item's tooltip under its name, read from Wowhead's tooltip (nether.wowhead.com/forever/tooltip/item):
 * a cell headed by <th> goes on the right of its line (slot and armour type), each line keeps the colour of its first
 * words, Wowhead's own additions (where it drops, its chance) are left out and the sell price ends it.
 */
export function parseWowheadTooltip(html: string): TooltipLine[] {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<b class="q\d*">[\s\S]*?<\/b>/, "")
    .replace(/<div class="whtt-[^"]*">[\s\S]*?<\/div>/g, "");
  const lines: TooltipLine[] = [];
  const tones: (Tone | "white")[] = [];
  let left = "";
  let right = "";
  let onRight = false;
  let lineTone: Tone | "white" | undefined;

  const flush = (): void => {
    const text = left.replace(/\s+/g, " ").trim();
    const rightText = right.replace(/\s+/g, " ").trim();
    if (text !== "") {
      const tone = lineTone === "white" ? undefined : lineTone;
      lines.push({ text, ...(rightText === "" ? {} : { right: rightText }), ...(tone === undefined ? {} : { tone }) });
    }
    left = "";
    right = "";
    onRight = false;
    lineTone = undefined;
  };

  for (const token of body.split(/(<[^>]+>)/)) {
    const tag = /^<(\/?)([a-z0-9]+)([^>]*)>$/i.exec(token);
    if (tag === null) {
      const text = decode(token);
      if (text.trim() !== "" && lineTone === undefined && left.trim() === "" && !onRight) {
        lineTone = tones.at(-1) ?? "white";
      }
      if (onRight) {
        right += text;
      } else {
        left += text;
      }
      continue;
    }
    const [, closing, rawName = "", attributes = ""] = tag;
    const name = rawName.toLowerCase();
    if (LINE_BREAKS.has(name)) {
      flush();
    } else if (name === "th" && closing === "") {
      onRight = true;
    } else if (COLOURING.has(name)) {
      if (closing === "") {
        const classes = /class="([^"]*)"/.exec(attributes)?.[1];
        tones.push((classes === undefined ? undefined : toneOfClass(classes)) ?? tones.at(-1) ?? "white");
      } else {
        tones.pop();
      }
    }
  }
  flush();
  const price = sellPrice(html);
  return price === undefined ? lines : [...lines, price];
}
