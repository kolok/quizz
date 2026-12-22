import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getQuiz } from "@/lib/quizzes";
import { deleteQuiz, duplicateQuiz } from "@/app/actions/quizzes";
import { ShapeIcon } from "@/components/ShapeIcon";
import { POINTS_LABELS, SHAPES, SHAPE_COLORS } from "@/lib/game-types";

export default async function QuizPage({ params }: PageProps<"/quizzes/[id]">) {
  const { id } = await params;
  const [quiz, user] = await Promise.all([getQuiz(id), getCurrentUser()]);
  if (!quiz) notFound();
  const isOwner = user?.id === quiz.ownerId;
  if (!quiz.isPublic && !isOwner) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div className="card space-y-4">
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex-1">
            <h1 className="text-3xl font-black">{quiz.title}</h1>
            {quiz.description && <p className="mt-1 text-gray-600">{quiz.description}</p>}
            <p className="mt-2 text-sm text-gray-500">
              Par {quiz.owner.name} · {quiz.questions.length} questions · {quiz.playCount} partie
              {quiz.playCount > 1 ? "s" : ""} · {quiz.isPublic ? "Public" : "Privé"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={user ? `/quizzes/${quiz.id}/host` : `/login?next=/quizzes/${quiz.id}/host`}
              className="btn-primary"
            >
              ▶ Jouer en direct
            </Link>
            {isOwner && (
              <Link href={`/quizzes/${quiz.id}/edit`} className="btn-secondary">
                Modifier
              </Link>
            )}
            <form action={duplicateQuiz}>
              <input type="hidden" name="id" value={quiz.id} />
              <button className="btn-secondary">
                {isOwner ? "Dupliquer" : "Copier dans mes quiz"}
              </button>
            </form>
            {isOwner && (
              <form action={deleteQuiz}>
                <input type="hidden" name="id" value={quiz.id} />
                <button className="btn-danger">Supprimer</button>
              </form>
            )}
          </div>
        </div>
      </div>

      <ol className="space-y-3">
        {quiz.questions.map((q, i) => (
          <li key={q.id} className="card space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-500">
              <span>Question {i + 1}</span>
              <span className="rounded bg-gray-100 px-2 py-0.5">{q.timeLimit} s</span>
              <span className="rounded bg-gray-100 px-2 py-0.5">{POINTS_LABELS[q.points]}</span>
            </div>
            <p className="text-lg font-bold">{q.text}</p>
            {isOwner && (
              <ul className="grid gap-2 sm:grid-cols-2">
                {q.choices.map((c, j) => (
                  <li
                    key={c.id}
                    className={`flex items-center gap-2 rounded p-2 text-sm text-white ${c.isCorrect ? "ring-answer-green/40 ring-4" : "opacity-80"}`}
                    style={{ background: SHAPE_COLORS[SHAPES[j]] }}
                  >
                    <ShapeIcon shape={SHAPES[j]} className="h-4 w-4" />
                    <span className="flex-1">{c.text}</span>
                    {c.isCorrect && <span aria-label="Bonne réponse">✔</span>}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
