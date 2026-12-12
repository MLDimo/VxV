import type { Availability, CalendarNight } from "@vxv/server/domain/raidCalendar";
import { eventAudience } from "@vxv/server/domain/eventRoles";
import { eventPath } from "@vxv/server/domain/events";
import {
  eventTitle,
  formatDateTime,
  formatEventDate,
  formatMonth,
  formatShortEventDate,
  softReserveCount,
} from "@vxv/server/domain/labels";
import Link from "next/link";
import { AvailabilityForm } from "./AvailabilityForm";
import { Badge } from "./Badge";
import { MemberName } from "./MemberName";

/** The members who answered the same, each in their main character's class color. */
function Answers({ label, answers }: { label: string; answers: Availability[] }) {
  if (answers.length === 0) {
    return null;
  }
  return (
    <p className="mt-2 text-sm">
      <span className="text-lavender">
        {label} ({answers.length}) :{" "}
      </span>
      {answers.map((answer, index) => (
        <span key={answer.memberId}>
          {index > 0 && ", "}
          <MemberName name={answer.memberName} characterClass={answer.memberClass} />
        </span>
      ))}
    </p>
  );
}

function Night({ night, isOfficer }: { night: CalendarNight; isOfficer: boolean }) {
  const { event, open } = night;
  return (
    <li className="panel" aria-label={formatEventDate(event.startsAt)}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-pixel text-xl font-semibold text-ivory">{formatShortEventDate(event.startsAt)}</p>
          <p className="mt-1 text-sm text-muted">
            {[
              eventTitle(event),
              event.softReservesPerPlayer > 0
                ? `${softReserveCount(event.softReservesPerPlayer)} par joueur`
                : "Sans SR",
              eventAudience(event.role),
            ].join(" · ")}
          </p>
        </div>
        {open ? (
          <Link href={eventPath(event)} className="button-gold">
            Ouvert : s&apos;inscrire
          </Link>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone="muted">Ouvre le {formatDateTime(event.opensAt)}</Badge>
            {isOfficer && (
              <Link href={eventPath(event)} className="button-wood text-gold">
                Publier maintenant
              </Link>
            )}
          </div>
        )}
      </div>
      {!open && <AvailabilityForm eventId={event.id} mine={night.mine} />}
      <Answers label="Viennent" answers={night.coming} />
      <Answers label="Ne viennent pas" answers={night.away} />
    </li>
  );
}

/**
 * The raid nights to come, by month: open ones lead to their page, the others take whether the member comes, and
 * lead officers to their page to publish them before their turn.
 */
export function CalendarNights({ nights, isOfficer }: { nights: CalendarNight[]; isOfficer: boolean }) {
  if (nights.length === 0) {
    return <p className="mt-8 text-muted">Aucun raid prévu pour l&apos;instant.</p>;
  }
  const months = new Map<string, CalendarNight[]>();
  for (const night of nights) {
    const month = formatMonth(night.event.startsAt);
    months.set(month, [...(months.get(month) ?? []), night]);
  }
  return [...months].map(([month, monthNights]) => (
    <section key={month} className="mt-8">
      <h2 className="font-pixel text-lg text-lavender">{month}</h2>
      <ul className="mt-3 space-y-4">
        {monthNights.map((night) => (
          <Night key={night.event.id} night={night} isOfficer={isOfficer} />
        ))}
      </ul>
    </section>
  ));
}
