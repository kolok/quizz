import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { QuizCard } from "@/components/QuizCard";

export default async function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim() : "";
  const pattern = `%${search.replace(/[%_\\]/g, "\\$&")}%`;

  const rows = await db
    .select({
      id: schema.quizzes.id,
      title: schema.quizzes.title,
      description: schema.quizzes.description,
      playCount: schema.quizzes.playCount,
      ownerName: schema.users.name,
      questionCount: count(schema.questions.id),
    })
    .from(schema.quizzes)
    .innerJoin(schema.users, eq(schema.users.id, schema.quizzes.ownerId))
    .leftJoin(schema.questions, eq(schema.questions.quizId, schema.quizzes.id))
    .where(
      and(
        eq(schema.quizzes.isPublic, true),
        search
          ? or(ilike(schema.quizzes.title, pattern), ilike(schema.quizzes.description, pattern))
          : undefined,
      ),
    )
    .groupBy(schema.quizzes.id, schema.users.name)
    .orderBy(desc(schema.quizzes.playCount), desc(schema.quizzes.updatedAt))
    .limit(60);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <h1 className="text-3xl font-black">Découvrir</h1>
          <p className="text-gray-600">
            Des quiz publics, prêts à être joués ou copiés dans vos quiz.
          </p>
        </div>
        <form className="ml-auto flex w-full gap-2 sm:w-auto">
          <input
            name="q"
            defaultValue={search}
            placeholder="Rechercher un quiz…"
            className="input sm:w-72"
          />
          <button className="btn-primary">Rechercher</button>
        </form>
      </div>
      {rows.length === 0 ? (
        <p className="card text-center text-gray-600">
          Aucun quiz public{search ? " pour cette recherche" : " pour l'instant"}.
        </p>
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
