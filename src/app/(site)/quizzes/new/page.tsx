import { requireUser } from "@/lib/auth";
import { QuizEditor } from "../QuizEditor";

export default async function NewQuizPage() {
  await requireUser("/quizzes/new");
  return <QuizEditor />;
}
