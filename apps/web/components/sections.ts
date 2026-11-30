import { PLACES, type Place } from "@vxv/design";

/** The website's address of each place of the tavern. */
const SECTION_HREFS: Record<Place["id"], string> = {
  raid: "/raid",
  pvp: "/pvp",
  dice: "/paris",
  quests: "/quetes",
  ranking: "/ranking",
  artisans: "/artisans",
  journal: "/journal",
};

export function sectionHref(place: Place): string {
  return SECTION_HREFS[place.id];
}

/** Pages under another address that belong to a place: an event, the calendar and the loot history are the raid's. */
const OTHER_PAGES: readonly (readonly [string, Place["id"]])[] = [
  ["/evenements", "raid"],
  ["/calendrier", "raid"],
  ["/historique", "raid"],
];

/** The place a page of the website belongs to, if any. */
export function placeOfPath(path: string): Place | undefined {
  const within = (href: string) => path === href || path.startsWith(`${href}/`);
  const id =
    PLACES.find((place) => within(SECTION_HREFS[place.id]))?.id ?? OTHER_PAGES.find(([href]) => within(href))?.[1];
  return PLACES.find((place) => place.id === id);
}

/**
 * The sections of the site's menu (§1: Raid, PvP, Quêtes, Le Dé Pipé, Ranking, Artisans, Journal), then the Hall of
 * Fame, a page of the website only.
 */
export const SECTIONS = [
  ...["raid", "pvp", "quests", "dice", "ranking", "artisans", "journal"].flatMap((id) => {
    const place = PLACES.find((candidate) => candidate.id === id);
    return place ? [{ name: place.name, href: sectionHref(place) }] : [];
  }),
  { name: "Hall of Fame", href: "/hall-of-fame" },
];
