"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getQuiz, toEditable, type EditableQuiz } from "@/lib/quizzes";
import { TIME_LIMITS } from "@/lib/game-types";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function validate(input: EditableQuiz): string | null {
  if (!input.title?.trim()) return "Donnez un titre au quiz.";
  if (input.title.length > 120) return "Le titre est trop long (120 caractères max).";
  if (!Array.isArray(input.questions) || input.questions.length === 0)
    return "Ajoutez au moins une question.";
  if (input.questions.length > 100) return "100 questions maximum.";
  for (const [i, q] of input.questions.entries()) {
    const n = i + 1;
    if (!q.text?.trim()) return `La question ${n} n'a pas d'intitulé.`;
    if (q.text.length > 300) return `La question ${n} est trop longue (300 caractères max).`;
    if (!(TIME_LIMITS as readonly number[]).includes(q.timeLimit))
      return `Temps invalide pour la question ${n}.`;
    if (!["standard", "double", "none"].includes(q.points))
      return `Points invalides pour la question ${n}.`;
    const filled = q.choices.filter((c) => c.text.trim());
    if (filled.length < 2) return `La question ${n} doit avoir au moins deux réponses.`;
    if (q.choices.length > 4) return `La question ${n} a trop de réponses (4 max).`;
    if (!filled.some((c) => c.isCorrect)) return `Indiquez la bonne réponse de la question ${n}.`;
    if (filled.some((c) => c.text.length > 120))
      return `Une réponse de la question ${n} est trop longue (120 max).`;
  }
  return null;
}

async function writeQuestions(tx: Tx, quizId: string, questions: EditableQuiz["questions"]) {
  for (const [position, q] of questions.entries()) {
    const [row] = await tx
      .insert(schema.questions)
      .values({ quizId, position, text: q.text.trim(), timeLimit: q.timeLimit, points: q.points })
      .returning({ id: schema.questions.id });
    const choices = q.choices.filter((c) => c.text.trim());
    await tx.insert(schema.choices).values(
      choices.map((c, i) => ({
        questionId: row.id,
        position: i,
        text: c.text.trim(),
        isCorrect: c.isCorrect,
      })),
    );
  }
}

export async function saveQuiz(input: EditableQuiz): Promise<{ error: string } | { id: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Votre session a expiré, reconnectez-vous." };
  const error = validate(input);
  if (error) return { error };

  const values = {
    title: input.title.trim(),
    description: (input.description ?? "").trim().slice(0, 500),
    isPublic: !!input.isPublic,
  };

  const id = await db.transaction(async (tx) => {
    let quizId = input.id;
    if (quizId) {
      const updated = await tx
        .update(schema.quizzes)
        .set({ ...values, updatedAt: new Date() })
        .where(and(eq(schema.quizzes.id, quizId), eq(schema.quizzes.ownerId, user.id)))
        .returning({ id: schema.quizzes.id });
      if (updated.length === 0) return null;
      await tx.delete(schema.questions).where(eq(schema.questions.quizId, quizId));
    } else {
      const [row] = await tx
        .insert(schema.quizzes)
        .values({ ...values, ownerId: user.id })
        .returning({ id: schema.quizzes.id });
      quizId = row.id;
    }
    await writeQuestions(tx, quizId, input.questions);
    return quizId;
  });

  if (!id) return { error: "Quiz introuvable." };
  revalidatePath("/quizzes");
  revalidatePath("/discover");
  return { id };
}

export async function deleteQuiz(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const id = String(formData.get("id") ?? "");
  await db
    .delete(schema.quizzes)
    .where(and(eq(schema.quizzes.id, id), eq(schema.quizzes.ownerId, user.id)));
  revalidatePath("/quizzes");
  redirect("/quizzes");
}

export async function duplicateQuiz(formData: FormData) {
  const user = await getCurrentUser();
  const id = String(formData.get("id") ?? "");
  if (!user) redirect(`/login?next=/quizzes/${id}`);
  const quiz = await getQuiz(id);
  if (!quiz || (!quiz.isPublic && quiz.ownerId !== user.id)) redirect("/discover");
  const source = toEditable(quiz);
  const newId = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.quizzes)
      .values({
        ownerId: user.id,
        title: quiz.ownerId === user.id ? `${source.title} (copie)` : source.title,
        description: source.description,
        isPublic: false,
      })
      .returning({ id: schema.quizzes.id });
    await writeQuestions(tx, row.id, source.questions);
    return row.id;
  });
  revalidatePath("/quizzes");
  redirect(`/quizzes/${newId}/edit`);
}
