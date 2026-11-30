import { expect, test } from "@playwright/test";
import { daysLater, instantToWallClock } from "@vxv/server/domain/dateTime";
import { formatDateTime, formatEventDate } from "@vxv/server/domain/labels";
import { discordEventMessage } from "./fakeDiscord";
import { signInAs } from "./sessions";

// The calendar keeps the nights of the next weeks only: the first one is two days from now.
const first = daysLater(new Date(), 2, "21:00");
const second = daysLater(first, 7);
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
  });

  test("an officer stops the series: the nights not opened yet leave the calendar", async ({ page, context }) => {
    await signInAs(context, "officer");
    await page.goto("/calendrier");
    const firstNight = page.getByRole("listitem", { name: formatEventDate(first) });
    await firstNight.getByRole("link", { name: "Ouvert : s'inscrire" }).click();
    const deletion = page.getByRole("form", { name: "Supprimer l'événement" });
    await deletion.getByLabel("Motif de la suppression (visible dans le journal)").fill("Fin du test");
    await deletion.getByRole("button", { name: "Supprimer l'événement" }).click();
    await expect(page).toHaveURL(/\/raid$/);

    await page.goto("/calendrier");
    const stop = page.getByRole("form", { name: /^Arrêter : La salle des Thanes, chaque / });
    await stop.getByLabel("Motif de l'arrêt (visible dans le journal)").fill("Fin de saison");
    await stop.getByRole("button", { name: "Arrêter la programmation" }).click();
    await expect(page.getByRole("listitem", { name: formatEventDate(second) })).toHaveCount(0);
    await expect(page.getByText("Aucun raid programmé chaque semaine.")).toBeVisible();
    await page.goto("/journal");
    await expect(page.getByRole("listitem").filter({ hasText: "Motif : Fin de saison" })).toContainText(
      "Programmation de raids arrêtée",
    );
  });
});
