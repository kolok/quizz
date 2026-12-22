import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getQuiz, toEditable } from "@/lib/quizzes";
import { QuizEditor } from "../../QuizEditor";

export default async function EditQuizPage({ params }: PageProps<"/quizzes/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/quizzes/${id}/edit`);
  const quiz = await getQuiz(id);
  if (!quiz || quiz.ownerId !== user.id) notFound();
  return <QuizEditor initial={toEditable(quiz)} />;
}
