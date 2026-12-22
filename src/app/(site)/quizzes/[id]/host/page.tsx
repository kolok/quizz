import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getQuiz } from "@/lib/quizzes";
import { HostSetup } from "./HostSetup";

export default async function HostSetupPage({ params }: PageProps<"/quizzes/[id]/host">) {
  const { id } = await params;
  const user = await requireUser(`/quizzes/${id}/host`);
  const quiz = await getQuiz(id);
  if (!quiz || (!quiz.isPublic && quiz.ownerId !== user.id)) notFound();
  return <HostSetup quizId={quiz.id} title={quiz.title} questionCount={quiz.questions.length} />;
}
