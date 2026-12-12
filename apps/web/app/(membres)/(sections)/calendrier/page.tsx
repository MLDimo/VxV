import { canManageRaids } from "@vxv/server";
import { eventAudience } from "@vxv/server/domain/eventRoles";
import { formatDateTime, formatWeekly, raidTitle, softReserveCount } from "@vxv/server/domain/labels";
import { NIGHT_OPENING_HOUR } from "@vxv/server/domain/raidSeries";
import Link from "next/link";
import { CalendarNights } from "@/components/CalendarNights";
import { RaidNav } from "@/components/RaidNav";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SeriesStopForm } from "@/components/SeriesStopForm";
import { getApplication } from "@/server/application";
import { requireMember } from "@/server/session";

export default async function CalendarPage() {
  const member = await requireMember();
  const { raidCalendar } = getApplication();
  const isOfficer = canManageRaids(member.roles);
  const [nights, series] = await Promise.all([
    raidCalendar.listNights(member),
    isOfficer ? raidCalendar.listSeries() : [],
  ]);
  return (
    <>
      <ScreenHeader kicker="Conseil de guerre" title="Calendrier des raids">
        {isOfficer && (
          <Link href="/calendrier/programmer" className="button-wood text-gold">
            Programmer des raids
          </Link>
        )}
      </ScreenHeader>
      <RaidNav current="/calendrier" />
      <p className="mt-6 max-w-3xl text-muted">
        Seul le prochain raid de chaque rôle Discord est ouvert : le suivant s&apos;ouvre le lendemain, à{" "}
        {NIGHT_OPENING_HOUR} h. Son message part alors sur Discord, les inscriptions et les SR commencent. D&apos;ici
        là, dites seulement si vous venez.
      </p>
      <CalendarNights nights={nights} isOfficer={isOfficer} />

      {isOfficer && (
        <section className="panel-officer mt-10">
          <h2 className="font-pixel text-lg text-ivory">Officiers · programmations</h2>
          {series.length === 0 ? (
            <p className="mt-2 text-muted">Aucun raid programmé chaque semaine.</p>
          ) : (
            <ul className="mt-2 space-y-6">
              {series.map((planned) => {
                const label = `${raidTitle(planned.raids.map((raid) => raid.name))}, ${formatWeekly(planned.firstStartsAt)}`;
                return (
                  <li key={planned.id}>
                    <p className="text-ivory">{label}</p>
                    <p className="text-sm text-muted">
                      {[
                        `dès le ${formatDateTime(planned.firstStartsAt)}`,
                        planned.softReservesPerPlayer > 0
                          ? `${softReserveCount(planned.softReservesPerPlayer)} par joueur`
                          : "Sans SR",
                        eventAudience(planned.role),
                      ].join(" · ")}
                    </p>
                    <SeriesStopForm seriesId={planned.id} label={label} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
