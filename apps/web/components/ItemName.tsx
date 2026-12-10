"use client";

import type { ItemLook, ItemTooltip, TooltipTone } from "@vxv/server/domain/itemLooks";
import { useState } from "react";
import { createPortal } from "react-dom";

/** The game's colour of each quality, from poor (0) to heirloom (7). */
const QUALITY_CLASSES = [
  "text-quality-poor",
  "text-quality-common",
  "text-quality-uncommon",
  "text-quality-rare",
  "text-quality-epic",
  "text-quality-legendary",
  "text-quality-artifact",
  "text-quality-heirloom",
] as const;

const TONE_CLASSES: Record<TooltipTone, string> = {
  yellow: "text-tooltip-yellow",
  green: "text-quality-uncommon",
  grey: "text-quality-poor",
};

/** An item whose quality is not known yet keeps the site's colour of loot. */
function qualityClass(quality: number | undefined): string {
  return (quality === undefined ? undefined : QUALITY_CLASSES[quality]) ?? "text-epic";
}

/** Each tooltip asked once per page: the same item is often listed several times. */
const tooltips = new Map<number, Promise<ItemTooltip | undefined>>();

function fetchTooltip(itemId: number): Promise<ItemTooltip | undefined> {
  let tooltip = tooltips.get(itemId);
  if (tooltip === undefined) {
    tooltip = fetch(`/api/objets/${String(itemId)}`)
      .then((response) => (response.ok ? (response.json() as Promise<ItemTooltip>) : undefined))
      .catch(() => undefined);
    tooltips.set(itemId, tooltip);
  }
  return tooltip;
}

function ItemIcon({ icon, size }: { icon: string | undefined; size: number }) {
  return icon === undefined ? null : (
    // eslint-disable-next-line @next/next/no-img-element -- a game icon at its exact size, no optimisation
    <img
      src={`/images/objets/${icon}.jpg`}
      alt=""
      width={size}
      height={size}
      className="inline-block shrink-0 ring-1 ring-tooltip-edge"
    />
  );
}

/** Where the tooltip opens: under the name, or above it in the lower part of the window. */
interface Place {
  left: number;
  top?: number;
  bottom?: number;
}

const GAP = 6;
const LOWER_PART = 0.55;

function placeNear(element: Element): Place {
  const box = element.getBoundingClientRect();
  return box.bottom > window.innerHeight * LOWER_PART
    ? { left: box.left, bottom: window.innerHeight - box.top + GAP }
    : { left: box.left, top: box.bottom + GAP };
}

/** The tooltip as the game draws it: the icon, the name in its quality's colour, then the lines. */
function Tooltip({ tooltip, place }: { tooltip: ItemTooltip; place: Place }) {
  return (
    <span
      role="tooltip"
      style={place}
      className="pointer-events-none fixed z-50 flex w-max items-start max-w-80 gap-2 border border-tooltip-edge bg-tooltip-ground p-2 text-left text-sm leading-snug font-normal text-quality-common shadow-lg"
    >
      <ItemIcon icon={tooltip.icon} size={36} />
      <span className="flex min-w-0 flex-col">
        <span className={`font-bold ${qualityClass(tooltip.quality)}`}>{tooltip.name}</span>
        {tooltip.lines.map((line, index) => (
          <span key={index} className={`flex justify-between gap-6 ${line.tone ? TONE_CLASSES[line.tone] : ""}`}>
            <span>{line.text}</span>
            {line.right !== undefined && <span>{line.right}</span>}
          </span>
        ))}
      </span>
    </span>
  );
}

/** An item as the game shows it: its icon, its name in its quality's colour and, on hover, its tooltip. */
export function ItemName({
  itemId,
  name,
  look,
  className = "",
}: {
  itemId: number;
  name: string;
  look: ItemLook;
  /** Classes of the name, which replace its quality's colour (an item struck off the list, for one). */
  className?: string;
}) {
  const [shown, setShown] = useState<{ tooltip: ItemTooltip; place: Place }>();
  const [hovered, setHovered] = useState(false);

  const show = (element: Element) => {
    setHovered(true);
    const place = placeNear(element);
    void fetchTooltip(itemId).then((tooltip) => {
      setShown(tooltip && { tooltip, place });
    });
  };
  const hide = () => {
    setHovered(false);
    setShown(undefined);
  };

  return (
    <span
      className="inline-flex items-center gap-2"
      onMouseEnter={(event) => {
        show(event.currentTarget);
      }}
      onMouseLeave={hide}
    >
      <ItemIcon icon={look.icon} size={20} />
      <span className={className === "" ? qualityClass(look.quality) : className}>{name}</span>
      {hovered && shown && createPortal(<Tooltip tooltip={shown.tooltip} place={shown.place} />, document.body)}
    </span>
  );
}
