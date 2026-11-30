"use client";

import { useActionState } from "react";
import { setAvailability } from "@/app/actions/calendar";
import { ActionMessages } from "./ActionMessages";
import { IDLE } from "./actionState";

const ANSWERS = [
  { available: true, label: "Je viens" },
  { available: false, label: "Je ne viens pas" },
] as const;

/** Whether the member will come to a night of the calendar not opened yet: their answer is the pressed button. */
export function AvailabilityForm({ eventId, mine }: { eventId: string; mine: boolean | undefined }) {
  const [state, action, pending] = useActionState(setAvailability, IDLE);
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="eventId" value={eventId} />
      <div className="flex flex-wrap gap-3">
        {ANSWERS.map(({ available, label }) => (
          <button
            key={label}
            type="submit"
            name="available"
            value={String(available)}
            disabled={pending}
            aria-pressed={mine === available}
            className={mine === available ? "button-pixel" : "button-wood text-parchment"}
          >
            {label}
          </button>
        ))}
      </div>
      <ActionMessages state={state} />
    </form>
  );
}
