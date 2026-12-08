import { expect, test } from "@playwright/test";
import { RAIDER_ROLE, WEB_ENVIRONMENT } from "./environment";
import { discordChannels, discordEventMessage } from "./fakeDiscord";
import { readSeed, signInAs } from "./sessions";

test.describe.serial("raid events", () => {
  test("an officer creates an event on a raid for a role, with its channel, shown on the Raid page, on Discord and in the journal", async ({
    page,
    context,
    request,
  }) => {
    await signInAs(context, "officer");
    await page.goto("/raid");
    await page.getByRole("link", { name: "Créer un événement" }).click();
    await page.getByLabel("Date et heure (heure de Paris)").fill("2030-12-12T21:00");
    await page.getByLabel("La salle des Thanes").check();
    await page.getByLabel("SR par joueur").fill("2");
    await page.getByLabel("Qui peut s'inscrire (rôle Discord)").selectOption({ label: RAIDER_ROLE });
    await page.getByLabel("Créer un salon Discord pour l'événement").check();
    await page.getByLabel("Motif (visible dans le journal)").fill("Raid de test");
    await page.getByRole("button", { name: "Créer l'événement" }).click();

    await expect(page.getByRole("heading", { name: "La salle des Thanes" })).toBeVisible();
    await expect(page.getByText("jeudi 12 décembre 2030 à 21:00")).toBeVisible();
    await expect(page.getByText("2 SR par joueur", { exact: true })).toBeVisible();
    await expect(page.getByText("Réservé à Raideur R1", { exact: true })).toBeVisible();
    const message = await discordEventMessage(request, page.url().split("/").pop() ?? "");
    expect(message?.channelId).toBe(WEB_ENVIRONMENT.DISCORD_RAID_CHANNEL_ID);
    expect(message?.embed?.title).toBe("🄻🄰 🅂🄰🄻🄻🄴 🄳🄴🅂 🅃🄷🄰🄽🄴🅂");
    expect(message?.embed?.description).toContain(`👥 Réservé à <@&${readSeed().raiderRoleId}>`);
    const channel = (await discordChannels(request)).find((candidate) => candidate.name === "raid-12-12");
    expect(channel?.permissionOverwrites?.map((overwrite) => overwrite.id)).toContain(readSeed().raiderRoleId);
    expect(message?.embed?.description).toContain(`💬 <#${channel?.id ?? ""}>`);

    await page.getByRole("link", { name: "Raid", exact: true }).click();
    await expect(
      page.getByRole("link", { name: /La salle des Thanes/ }).filter({ hasText: "12 décembre 2030" }),
    ).toContainText("Réservé à Raideur R1");
    await page.getByRole("link", { name: "Journal" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Motif : Raid de test" })).toContainText(
      "La salle des Thanes, le 12/12/2030 21:00, 2 SR par joueur. Réservé à Raideur R1, avec son salon Discord",
    );
  });

  test("an officer creates a raid night without soft reserve: every item goes to a free roll", async ({
    page,
    context,
  }) => {
    await signInAs(context, "officer");
    await page.goto("/evenements/nouveau");
    await page.getByLabel("Date et heure (heure de Paris)").fill("2030-12-26T21:00");
    await page.getByLabel("La salle des Thanes").check();
    await page.getByLabel("SR par joueur").fill("0");
    await page.getByLabel("Qui peut s'inscrire (rôle Discord)").selectOption({ label: "Tout le monde" });
    await page.getByLabel("Motif (visible dans le journal)").fill("Raid sans SR");
    await page.getByRole("button", { name: "Créer l'événement" }).click();

    await expect(page.getByText("jeudi 26 décembre 2030 à 21:00")).toBeVisible();
    await expect(page.getByText("Sans SR", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Soirée sans SR : chaque objet se joue en roll libre/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Corriger les SR d'un joueur" })).toHaveCount(0);
  });

  test("an officer sees why an event is refused", async ({ page, context }) => {
    await signInAs(context, "officer");
    await page.goto("/evenements/nouveau");
    await page.getByLabel("Date et heure (heure de Paris)").fill("2030-12-12T21:00");
    await page.getByLabel("Qui peut s'inscrire (rôle Discord)").selectOption({ label: "Tout le monde" });
    await page.getByLabel("Motif (visible dans le journal)").fill("Sans raid");
    await page.getByRole("button", { name: "Créer l'événement" }).click();
    await expect(page.getByRole("status")).toContainText("Choisissez au moins un raid.");
  });

  test("a member sees the event but cannot create one", async ({ page, context }) => {
    await signInAs(context, "member");
    await page.goto("/raid");
    await expect(
      page.getByRole("link", { name: /La salle des Thanes/ }).filter({ hasText: "12 décembre 2030" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Créer un événement" })).toHaveCount(0);
    await page.goto("/evenements/nouveau");
    await expect(page).toHaveURL(/\/$/);
  });

  test("an officer deletes an event: gone from the Raid page and from Discord, kept in the journal", async ({
    page,
    context,
    request,
  }) => {
    await signInAs(context, "officer");
    await page.goto("/evenements/nouveau");
    await page.getByLabel("Date et heure (heure de Paris)").fill("2030-12-19T21:00");
    await page.getByLabel("La salle des Thanes").check();
    await page.getByLabel("Qui peut s'inscrire (rôle Discord)").selectOption({ label: "Tout le monde" });
    await page.getByLabel("Motif (visible dans le journal)").fill("Raid en trop");
    await page.getByRole("button", { name: "Créer l'événement" }).click();
    await expect(page.getByText("jeudi 19 décembre 2030 à 21:00")).toBeVisible();
    const eventId = page.url().split("/").pop() ?? "";
    expect(await discordEventMessage(request, eventId)).toBeDefined();

    const deletion = page.getByRole("form", { name: "Supprimer l'événement" });
    await deletion.getByLabel("Motif de la suppression (visible dans le journal)").fill("Créé par erreur");
    await deletion.getByRole("button", { name: "Supprimer l'événement" }).click();

    await expect(page).toHaveURL(/\/raid$/);
    await expect(
      page.getByRole("link", { name: /La salle des Thanes/ }).filter({ hasText: "19 décembre 2030" }),
    ).toHaveCount(0);
    expect(await discordEventMessage(request, eventId)).toBeUndefined();
    await page.goto(`/evenements/${eventId}`);
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
    await page.goto("/journal");
    await expect(page.getByRole("listitem").filter({ hasText: "Motif : Créé par erreur" })).toContainText(
      "Événement supprimé",
    );
  });
});
