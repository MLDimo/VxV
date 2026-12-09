"use client";

import type { EventRoleChoice, RaidSummary } from "@vxv/server";
import { NIGHT_OPENING_HOUR } from "@vxv/server/domain/raidSeries";
import { useActionState } from "react";
import { createRaidSeries } from "@/app/actions/calendar";
import { createEvent } from "@/app/actions/events";
import { ActionMessages } from "./ActionMessages";
import { IDLE } from "./actionState";
import { EventRoleField } from "./EventRoleField";
import { Field, ReasonField } from "./Field";

/** A raid night planned alone, or every week from the first one (the raid calendar). */
const VARIANTS = {
  event: {
    action: createEvent,
    dateLabel: "Date et heure (heure de Paris)",
    note: undefined,
    reason: "Raid de la semaine",
    submit: "Créer l'événement",
    pending: "Création…",
    channel: true,
  },
  series: {
    action: createRaidSeries,
    dateLabel: "Premier raid, date et heure (heure de Paris)",
    note:
      "Puis chaque semaine, le même jour à la même heure, jusqu'à l'arrêt de la programmation. Chaque raid s'ouvre " +
      `(message Discord, inscriptions et SR) le lendemain du raid précédent du même rôle, à ${String(NIGHT_OPENING_HOUR)} h.`,
    reason: "Raid du mercredi",
    submit: "Programmer les raids",
    pending: "Programmation…",
    channel: false,
  },
} as const;

export function EventForm({
  variant = "event",
  raids,
  roles,
  minSoftReserves,
  defaultSoftReserves,
  maxSoftReserves,
}: {
  variant?: keyof typeof VARIANTS;
  raids: RaidSummary[];
  /** The Discord roles the event may be reserved to, everybody first. */
  roles: EventRoleChoice[];
  minSoftReserves: number;
  defaultSoftReserves: number;
  maxSoftReserves: number;
}) {
  const labels = VARIANTS[variant];
  const [state, action, pending] = useActionState(labels.action, IDLE);
  return (
    <form action={action} className="mt-6 max-w-lg space-y-5">
      <Field label={labels.dateLabel}>
        <input type="datetime-local" name="startsAt" required className="field" />
      </Field>
      {labels.note && <p className="text-sm text-muted">{labels.note}</p>}
      <fieldset>
        <legend className="text-sm text-lavender">Raids de la soirée</legend>
        <div className="mt-2 space-y-2">
          {raids.map((raid) => (
            <label key={raid.id} className="flex items-center gap-2">
              <input type="checkbox" name="raidIds" value={raid.id} />
              {raid.name}
            </label>
          ))}
        </div>
      </fieldset>
      <EventRoleField roles={roles} />
      <Field label="SR par joueur (0 : sans SR, tout en roll libre)">
        <input
          type="number"
          name="softReservesPerPlayer"
          min={minSoftReserves}
          max={maxSoftReserves}
          defaultValue={defaultSoftReserves}
          required
          className="field"
        />
      </Field>
      {labels.channel && (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="withChannel" className="mt-1" />
          <span>
            Créer un salon Discord pour l&apos;événement
            <span className="block text-sm text-muted">
              Nommé raid-JJ-MM, ouvert avec le message de l&apos;événement, visible des seuls membres du rôle choisi,
              supprimé à la fin du raid.
            </span>
          </span>
        </label>
      )}
      <ReasonField placeholder={labels.reason} />
      <button type="submit" disabled={pending} className="button-pixel">
        {pending ? labels.pending : labels.submit}
      </button>
      <ActionMessages state={state} />
    </form>
  );
}
