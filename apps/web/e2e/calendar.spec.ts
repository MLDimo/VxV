import { expect, test } from "@playwright/test";
import { daysLater, instantToWallClock } from "@vxv/server/domain/dateTime";
import { formatDateTime, formatEventDate } from "@vxv/server/domain/labels";
import { discordEventMessage } from "./fakeDiscord";
import { signInAs } from "./sessions";

// The calendar keeps the nights of the next weeks only: the first one is two days from now.
const first = daysLater(new Date(), 2, "21:00");
const second = daysLater(first, 7);
const third = daysLater(second, 7);
const secondOpening = daysLater(first, 1, "09:00");
const REASON = "Raid de la semaine programmé";

test.describe.serial("raid calendar", () => {
  test("an officer plans a raid night every week: the first one opens on Discord, the next one later", async ({
    page,
    context,
    request,
  }) => {
    await signInAs(context, "officer");
    await page.goto("/calendrier");
    await page.getByRole("link", { name: "Programmer des raids" }).click();
    await page.getByLabel("Premier raid, date et heure (heure de Paris)").fill(instantToWallClock(first));
    await page.getByLabel("La salle des Thanes").check();
    await page.getByLabel("Qui peut s'inscrire (rôle Discord)").selectOption({ label: "Tout le monde" });
    await page.getByLabel("Motif (visible dans le journal)").fill(REASON);
    await page.getByRole("button", { name: "Programmer les raids" }).click();

    await expect(page).toHaveURL(/\/calendrier$/);
    const firstNight = page.getByRole("listitem", { name: formatEventDate(first) });
    const signup = firstNight.getByRole("link", { name: "Ouvert : s'inscrire" });
    await expect(signup).toBeVisible();
    const firstId = (await signup.getAttribute("href"))?.split("/").pop() ?? "";
    expect(await discordEventMessage(request, firstId)).toBeDefined();
    const secondNight = page.getByRole("listitem", { name: formatEventDate(second) });
    await expect(secondNight).toContainText(`Ouvre le ${formatDateTime(secondOpening)}`);
    await expect(secondNight.getByRole("link", { name: "Ouvert : s'inscrire" })).toHaveCount(0);
    await expect(page.getByRole("form", { name: /^Arrêter : La salle des Thanes, chaque / })).toBeVisible();
  });

  test("a member says whether they come to a night not opened yet", async ({ page, context }) => {
    await signInAs(context, "member");
    await page.goto("/calendrier");
    const secondNight = page.getByRole("listitem", { name: formatEventDate(second) });
    await secondNight.getByRole("button", { name: "Je viens" }).click();
    await expect(secondNight.getByRole("status")).toContainText("Noté : vous venez.");
    await expect(secondNight.getByRole("button", { name: "Je viens" })).toHaveAttribute("aria-pressed", "true");
    await expect(secondNight).toContainText("Viennent (1)");
    await expect(page.getByRole("link", { name: "Programmer des raids" })).toHaveCount(0);
    await expect(secondNight.getByRole("link", { name: "Publier maintenant" })).toHaveCount(0);
  });

  test("an officer publishes the next night now: both nights are open, on Discord too", async ({
    page,
    context,
    request,
  }) => {
    await signInAs(context, "officer");
    await page.goto("/calendrier");
    await page
      .getByRole("listitem", { name: formatEventDate(second) })
      .getByRole("link", { name: "Publier maintenant" })
      .click();
    const publication = page.getByRole("form", { name: "Publier maintenant" });
    await publication.getByLabel("Motif de la publication (visible dans le journal)").fill("Les deux raids ensemble");
    await publication.getByRole("button", { name: "Publier maintenant" }).click();

    await expect(page.getByRole("form", { name: "Publier maintenant" })).toHaveCount(0);
    const secondId = page.url().split("/").pop() ?? "";
    expect(await discordEventMessage(request, secondId)).toBeDefined();
    await page.goto("/calendrier");
    for (const date of [first, second]) {
      await expect(
        page.getByRole("listitem", { name: formatEventDate(date) }).getByRole("link", { name: "Ouvert : s'inscrire" }),
      ).toBeVisible();
    }
    await page.goto("/journal");
    await expect(page.getByRole("listitem").filter({ hasText: "Motif : Les deux raids ensemble" })).toContainText(
      "Soirée publiée avant son tour",
    );
  });

  test("an officer deletes the open night: the next one opens, then stops the series", async ({ page, context }) => {
    await signInAs(context, "officer");
    const deleteNight = async (date: Date, reason: string) => {
      await page.goto("/calendrier");
      const night = page.getByRole("listitem", { name: formatEventDate(date) });
      await night.getByRole("link", { name: "Ouvert : s'inscrire" }).click();
      const deletion = page.getByRole("form", { name: "Supprimer l'événement" });
      await deletion.getByLabel("Motif de la suppression (visible dans le journal)").fill(reason);
      await deletion.getByRole("button", { name: "Supprimer l'événement" }).click();
      await expect(page).toHaveURL(/\/raid$/);
    };
    await deleteNight(first, "Fin du test");

    await page.goto("/calendrier");
    const secondNight = page.getByRole("listitem", { name: formatEventDate(second) });
    await expect(secondNight.getByRole("link", { name: "Ouvert : s'inscrire" })).toBeVisible();
    const stop = page.getByRole("form", { name: /^Arrêter : La salle des Thanes, chaque / });
    await stop.getByLabel("Motif de l'arrêt (visible dans le journal)").fill("Fin de saison");
    await stop.getByRole("button", { name: "Arrêter la programmation" }).click();
    await expect(page.getByRole("listitem", { name: formatEventDate(third) })).toHaveCount(0);
    await expect(secondNight).toBeVisible();
    await expect(page.getByText("Aucun raid programmé chaque semaine.")).toBeVisible();
    await page.goto("/journal");
    await expect(page.getByRole("listitem").filter({ hasText: "Motif : Fin de saison" })).toContainText(
      "Programmation de raids arrêtée",
    );
    // The night opened stays, as any event: deleted, it delays no raid for everybody of the other tests.
    await deleteNight(second, "Fin du test");
  });
});
