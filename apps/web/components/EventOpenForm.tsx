"use client";

import { useActionState } from "react";
import { openEventNow } from "@/app/actions/events";
import { ActionMessages } from "./ActionMessages";
import { IDLE } from "./actionState";
import { ReasonField } from "./Field";

/** Officers publish a raid night not opened yet, with a reason: sign-ups, soft reserves and Discord at once. */
export function EventOpenForm({ eventId }: { eventId: string }) {
  const [state, action, pending] = useActionState(openEventNow, IDLE);
  return (
    <form action={action} aria-label="Publier maintenant" className="mt-3 grid gap-2">
      <input type="hidden" name="eventId" value={eventId} />
      <ReasonField label="Motif de la publication" />
      <div>
        <button type="submit" disabled={pending} className="button-gold">
          Publier maintenant
        </button>
        <ActionMessages state={state} />
      </div>
    </form>
  );
}
