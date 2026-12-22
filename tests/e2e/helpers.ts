import { expect, type Page } from "@playwright/test";

export const PASSWORD = "e2e-password-123";

export function unique(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Sign up a fresh host; ends on "Mes quiz". */
export async function signUp(page: Page, name = unique("host")) {
  const email = `${name}@e2e.test`;
  await page.goto("/register");
  await page.getByLabel("Nom").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("heading", { name: "Mes quiz" })).toBeVisible();
  return { name, email };
}

/** Create a one-question quiz whose first answer is the right one; ends on the quiz page. */
export async function createQuiz(page: Page, title = unique("Quiz")) {
  await page.goto("/quizzes/new");
  await page.getByLabel("Titre du quiz").fill(title);
  await page.getByLabel("Intitulé de la question").fill("Combien font 2 + 2 ?");
  await page.getByPlaceholder("Réponse 1").fill("4");
  await page.getByPlaceholder("Réponse 2").fill("5");
  await page.getByRole("button", { name: "Marquer comme bonne réponse" }).first().click();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  return title;
}
