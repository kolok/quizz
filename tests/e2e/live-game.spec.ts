import { devices, expect, test } from "@playwright/test";
import { createQuiz, signUp, unique } from "./helpers";

test("a host runs a live game and a player wins it", async ({ page, browser }) => {
  await signUp(page);
  const title = await createQuiz(page);

  // Host: options, then the lobby with the PIN.
  await page.getByRole("link", { name: "Jouer en direct" }).click();
  await page.getByRole("button", { name: "Lancer la partie" }).click();
  await expect(page).toHaveURL(/\/live\/\d{6}$/);
  const pin = page.url().split("/").pop()!;
  await expect(page.getByText("En attente des joueurs…")).toBeVisible();

  // Player on a phone: no account, PIN from the link, then a nickname.
  const phone = await browser.newContext({ ...devices["Pixel 7"], locale: "fr-FR" });
  const player = await phone.newPage();
  const nickname = unique("Joueur").slice(0, 20);
  await player.goto(`/play?pin=${pin}`);
  await player.getByLabel("Pseudo").fill(nickname);
  await player.getByRole("button", { name: "C'est parti !" }).click();
  await expect(player.getByText("Tu es dans la partie !")).toBeVisible();

  // The nickname shows up in the lobby, then the host starts.
  await expect(page.getByRole("button", { name: nickname })).toBeVisible();
  await page.getByRole("button", { name: "Commencer" }).click();
  await expect(page.getByRole("heading", { name: "Combien font 2 + 2 ?" })).toBeVisible();

  // Answers open after the intro: the player picks the red triangle (the right answer).
  await player.getByRole("button", { name: "Triangle" }).click();
  await expect(player.getByText("✔ Correct")).toBeVisible();
  await expect(page.getByText("1 réponse sur 1 joueur")).toBeVisible();

  // Last question: straight to the podium.
  await page.getByRole("button", { name: "Voir le podium" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(player.getByText("Victoire !")).toBeVisible();

  // The game is in the host's reports.
  await page.getByRole("link", { name: "Voir le rapport" }).click();
  await expect(page.getByRole("cell", { name: nickname })).toBeVisible();

  await phone.close();
});
