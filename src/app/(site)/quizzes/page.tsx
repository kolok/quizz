import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { QuizCard } from "@/components/QuizCard";

export default async function MyQuizzesPage() {
  const user = await requireUser("/quizzes");
  const rows = await db
    .select({
      id: schema.quizzes.id,
      title: schema.quizzes.title,
      description: schema.quizzes.description,
      playCount: schema.quizzes.playCount,
      isPublic: schema.quizzes.isPublic,
      questionCount: count(schema.questions.id),
    })
    .from(schema.quizzes)
    .leftJoin(schema.questions, eq(schema.questions.quizId, schema.quizzes.id))
    .where(eq(schema.quizzes.ownerId, user.id))
    .groupBy(schema.quizzes.id)
    .orderBy(desc(schema.quizzes.updatedAt));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <div className="flex items-center gap-4">
        <h1 className="text-3xl font-black">Mes quiz</h1>
        <Link href="/quizzes/new" className="btn-primary ml-auto">
          + Nouveau quiz
        </Link>
      </div>
      {rows.length === 0 ? (
        <div className="card space-y-3 text-center">
          <p className="text-gray-600">Vous n&apos;avez pas encore de quiz.</p>
          <div className="flex justify-center gap-3">
            <Link href="/quizzes/new" className="btn-primary">
              Créer un quiz
            </Link>
            <Link href="/discover" className="btn-secondary">
              Trouver un quiz
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {rows.map((quiz) => (
            <QuizCard key={quiz.id} quiz={quiz} />
          ))}
        </div>
      )}
    </div>
  );
}
