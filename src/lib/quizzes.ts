import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { PointsType } from "./scoring";

export type EditableQuiz = {
  id?: string;
  title: string;
  description: string;
  isPublic: boolean;
  questions: {
    text: string;
    timeLimit: number;
    points: PointsType;
    choices: { text: string; isCorrect: boolean }[];
  }[];
};

export async function getQuiz(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const quiz = await db.query.quizzes.findFirst({
    where: eq(schema.quizzes.id, id),
    with: {
      owner: { columns: { id: true, name: true } },
      questions: {
        orderBy: asc(schema.questions.position),
        with: { choices: { orderBy: asc(schema.choices.position) } },
      },
    },
  });
  return quiz ?? null;
}

export type FullQuiz = NonNullable<Awaited<ReturnType<typeof getQuiz>>>;

export function toEditable(quiz: FullQuiz): EditableQuiz {
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    isPublic: quiz.isPublic,
    questions: quiz.questions.map((q) => ({
      text: q.text,
      timeLimit: q.timeLimit,
      points: q.points,
      choices: q.choices.map((c) => ({ text: c.text, isCorrect: c.isCorrect })),
    })),
  };
}
