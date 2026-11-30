"use server";

import type { ActionState } from "@/components/actionState";
import { wallClockToInstant } from "@vxv/server/domain/dateTime";
import { getApplication } from "@/server/application";
import { formText, runFormAction, runRedirectAction } from "@/server/formActions";
import { requireMember, requireOfficer } from "@/server/session";

const CALENDAR = "/calendrier";

/** An officer plans a raid night every week: its first night is published on Discord at once. */
export async function createRaidSeries(_previous: ActionState, form: FormData): Promise<ActionState> {
  const officer = await requireOfficer();
  return runRedirectAction(async () => {
    const application = getApplication();
    await application.raidCalendar.createSeries(
      officer,
      {
        startsAt: wallClockToInstant(formText(form, "startsAt")),
        raidIds: form.getAll("raidIds").map(String),
        softReservesPerPlayer: Number(form.get("softReservesPerPlayer")),
        roleId: formText(form, "roleId"),
      },
      formText(form, "reason"),
    );
    await application.raidAnnouncements.publishOpened();
    return CALENDAR;
  }, ["/", "/raid", "/journal"]);
}

export async function stopRaidSeries(_previous: ActionState, form: FormData): Promise<ActionState> {
  const officer = await requireOfficer();
  return runFormAction(async () => {
    await getApplication().raidCalendar.stopSeries(officer, formText(form, "seriesId"), formText(form, "reason"));
    return "Programmation arrêtée.";
  }, [CALENDAR, "/journal"]);
}

/** A member says whether they will come to a night of the calendar not opened yet. */
export async function setAvailability(_previous: ActionState, form: FormData): Promise<ActionState> {
  const member = await requireMember();
  return runFormAction(async () => {
    const available = formText(form, "available") === "true";
    await getApplication().raidCalendar.setAvailability(member, formText(form, "eventId"), available);
    return available ? "Noté : vous venez." : "Noté : vous ne venez pas.";
  }, [CALENDAR]);
}
