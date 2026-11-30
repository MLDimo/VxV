"use client";

import { useActionState } from "react";
import { stopRaidSeries } from "@/app/actions/calendar";
import { ActionMessages } from "./ActionMessages";
import { IDLE } from "./actionState";
import { ReasonField } from "./Field";

/** Officers stop a series of the calendar, with a reason: its nights not opened yet leave the calendar. */
export function SeriesStopForm({ seriesId, label }: { seriesId: string; label: string }) {
  const [state, action, pending] = useActionState(stopRaidSeries, IDLE);
  return (
    <form action={action} aria-label={`Arrêter : ${label}`} className="mt-3 grid gap-2">
      <input type="hidden" name="seriesId" value={seriesId} />
      <ReasonField label="Motif de l'arrêt" />
      <div>
        <button type="submit" disabled={pending} className="button-wood text-loss">
          Arrêter la programmation
        </button>
        <ActionMessages state={state} />
      </div>
    </form>
  );
}
