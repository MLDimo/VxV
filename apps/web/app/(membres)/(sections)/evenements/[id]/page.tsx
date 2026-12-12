import { eventAudience } from "@vxv/server/domain/eventRoles";
import { eventPath, isEventOpen, notOpenRefusal } from "@vxv/server/domain/events";
import { formatDateTime, formatEventDate, eventTitle, softReserveCount } from "@vxv/server/domain/labels";
import { canManageRaids } from "@vxv/server";
import { isComing } from "@vxv/server/domain/signups";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AddonExport } from "@/components/AddonExport";
import { Badge } from "@/components/Badge";
import { EventDeleteForm } from "@/components/EventDeleteForm";
import { EventOpenForm } from "@/components/EventOpenForm";
import { EventSignups } from "@/components/EventSignups";
import { ExclusionForm } from "@/components/ExclusionForm";
import { RaidLogImportForm } from "@/components/RaidLogImportForm";
import { RaidNav } from "@/components/RaidNav";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SignupPanel } from "@/components/SignupPanel";
import { SoftReserveBoardForm } from "@/components/SoftReserveBoardForm";
import { SoftReserveOverrideForm } from "@/components/SoftReserveOverrideForm";
import { getApplication } from "@/server/application";
import { requireMember } from "@/server/session";

/** A raid night without soft reserve: how its loot is given. */
const NO_RESERVES =
  "Soirée sans SR : chaque objet se joue en roll libre, entre les classes qui peuvent l'équiper. Un objet exclu va au loot council.";

/** A raid named before its opening: its loot comes once read in game. */
const LOOT_UNKNOWN =
  "Le butin de ce raid n'est pas encore connu : les SR s'ouvriront dès qu'il sera ajouté. En attendant, inscrivez-vous.";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, member] = await Promise.all([params, requireMember()]);
  const { events, signups, characters, softReserves, addonExport } = getApplication();
  const event = await events.getEvent(id);
  if (event === undefined) {
    notFound();
  }
  if (event.kind === "pvp") {
    redirect(eventPath(event));
  }
  const isOfficer = canManageRaids(member.roles);
  const [eventSignups, board, ownCharacters, addonText] = await Promise.all([
    signups.listForEvent(event.id),
    softReserves.getBoard(member, event.id),
    characters.listMine(member),
    isOfficer ? addonExport.exportEvent(member, event.id) : undefined,
  ]);
  if (board === undefined) {
    notFound();
  }
  const mine = board.mySignup;
  const expected = eventSignups.filter((signup) => isComing(signup.status)).length;
  const withReserves = event.softReservesPerPlayer > 0;
  // A night of the raid calendar not opened yet: members only say in the calendar whether they come.
  const open = isEventOpen(event, new Date());

  return (
    <>
      <ScreenHeader kicker="Conseil de guerre" title={eventTitle(event)}>
        <span className="text-lavender">{formatEventDate(event.startsAt)}</span>
        <Badge tone="amethyst">{eventAudience(event.role)}</Badge>
        <Badge tone="gain">{expected} attendus</Badge>
        <Badge tone="gold">
          {!open
            ? `Ouvre le ${formatDateTime(event.opensAt)}`
            : !withReserves
              ? "Sans SR"
              : board.locked
                ? "SR verrouillées"
                : `SR jusqu'au ${formatDateTime(board.lockAt)}`}
        </Badge>
      </ScreenHeader>
      <RaidNav />

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[300px_minmax(0,1fr)]">
        {open ? (
          <SignupPanel
            eventId={event.id}
            characters={ownCharacters}
            current={mine}
            note={withReserves ? `${softReserveCount(event.softReservesPerPlayer)} par joueur` : "Sans SR"}
          />
        ) : (
          <section className="panel">
            <h2 className="font-pixel text-lg text-ivory">Mon inscription</h2>
            <p className="mt-2 text-muted">{notOpenRefusal(event)}</p>
            <Link href="/calendrier" className="button-gold mt-4 inline-block">
              Ouvrir le calendrier
            </Link>
          </section>
        )}
        <EventSignups signups={eventSignups} />
      </div>

      <section className="panel mt-8">
        <h2 className="font-pixel text-lg text-ivory">Soft reserves</h2>
        {!open ? (
          <p className="mt-2 text-muted">Les SR ouvrent le {formatDateTime(event.opensAt)}.</p>
        ) : withReserves && board.items.length === 0 ? (
          <p className="mt-2 text-muted">{LOOT_UNKNOWN}</p>
        ) : withReserves ? (
          <SoftReserveBoardForm
            key={mine?.characterId ?? "none"}
            eventId={event.id}
            items={board.items}
            allowance={board.allowance}
            characterClass={mine?.characterClass}
            reusable={board.reusable}
            locked={board.locked}
            lockLabel={formatDateTime(board.lockAt)}
          />
        ) : (
          <p className="mt-2 text-muted">{NO_RESERVES}</p>
        )}
      </section>

      {isOfficer && !open && (
        <section className="panel-officer mt-10">
          <h2 className="font-pixel text-lg text-ivory">Officiers · publier maintenant</h2>
          <p className="mt-1 text-sm text-muted">
            Cette soirée n&apos;est pas la prochaine : elle ouvre le {formatDateTime(event.opensAt)}. La publier
            maintenant ouvre ses inscriptions et ses SR et envoie son message sur Discord, en même temps que la soirée
            déjà ouverte.
          </p>
          <EventOpenForm eventId={event.id} />
        </section>
      )}

      {addonText !== undefined && (
        <section className="panel-officer mt-10">
          <h2 className="font-pixel text-lg text-ivory">Officiers · addon</h2>
          <p className="mt-1 text-sm text-muted">
            Collez ces données dans l&apos;addon : il les transmet à toute la guilde connectée. Recopiez-les après
            chaque changement, au plus tard une fois les SR verrouillées.
          </p>
          <AddonExport text={addonText} />
          <h3 className="mt-8 font-pixel text-ivory">Après le raid</h3>
          <p className="mt-1 text-sm text-muted">
            Collez le journal exporté par l&apos;addon (onglet Butin) : présents et objets donnés sont enregistrés, et
            le récap part sur Discord. Un nouvel import n&apos;ajoute que ce qui manque.
          </p>
          <RaidLogImportForm eventId={event.id} />
        </section>
      )}

      {isOfficer && (
        <section className="panel-officer mt-10">
          <h2 className="font-pixel text-lg text-ivory">Officiers · exclusions et corrections</h2>
          <p className="mt-1 text-sm text-muted">
            Exclure un objet retire les SR déjà posées dessus. Chaque changement est inscrit au journal.
          </p>
          <ExclusionForm eventId={event.id} items={board.items} />
          {withReserves && (
            <>
              <h3 className="mt-8 font-pixel text-ivory">Corriger les SR d&apos;un joueur</h3>
              <SoftReserveOverrideForm
                eventId={event.id}
                items={board.items}
                players={eventSignups.map(({ characterId, characterName, characterClass }) => ({
                  characterId,
                  characterName,
                  characterClass,
                }))}
              />
            </>
          )}
          <h3 className="mt-8 font-pixel text-ivory">Supprimer l&apos;événement</h3>
          <p className="mt-1 text-sm text-muted">
            Les inscriptions, les SR et le message Discord partent avec lui. Impossible une fois des présents ou des
            loots enregistrés.
          </p>
          <EventDeleteForm eventId={event.id} />
        </section>
      )}
    </>
  );
}
