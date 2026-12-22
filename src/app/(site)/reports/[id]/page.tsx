import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { MODE_LABELS, POINTS_LABELS, SHAPES, SHAPE_COLORS } from "@/lib/game-types";
import { ShapeIcon } from "@/components/ShapeIcon";

export default async function ReportPage({ params }: PageProps<"/reports/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/reports/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const game = await db.query.games.findFirst({
    where: and(eq(schema.games.id, id), eq(schema.games.hostId, user.id)),
    with: {
      players: { orderBy: (p, { desc }) => [desc(p.score), asc(p.nickname)] },
      answers: true,
    },
  });
  if (!game) notFound();

  const playerCount = game.players.length;
  const perQuestion = game.questions.map((q, index) => {
    const answers = game.answers.filter((a) => a.questionIndex === index);
    const correct = answers.filter((a) => a.isCorrect).length;
    const distribution = q.choices.map((_, c) => answers.filter((a) => a.choiceIndex === c).length);
    const avgTime = answers.length
      ? answers.reduce((s, a) => s + a.timeMs, 0) / answers.length / 1000
      : 0;
    return { q, index, answered: answers.length, correct, distribution, avgTime };
  });
  const totalAnswers = perQuestion.reduce((s, x) => s + x.answered, 0);
  const totalCorrect = perQuestion.reduce((s, x) => s + x.correct, 0);
  const accuracy = totalAnswers ? Math.round((totalCorrect / totalAnswers) * 100) : 0;

  const playerStats = game.players.map((p) => {
    const answers = game.answers.filter((a) => a.playerId === p.id);
    return {
      ...p,
      correct: answers.filter((a) => a.isCorrect).length,
      unanswered: game.questions.length - answers.length,
    };
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <div>
        <Link href="/reports" className="text-brand text-sm font-semibold">
          ← Rapports
        </Link>
        <h1 className="text-3xl font-black">{game.quizTitle}</h1>
        <p className="text-gray-600">
          {game.startedAt.toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" })} ·{" "}
          {MODE_LABELS[game.mode].label}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Joueurs" value={String(playerCount)} />
        <Stat label="Questions" value={String(game.questions.length)} />
        <Stat label="Bonnes réponses" value={`${accuracy} %`} />
      </div>

      <section className="card space-y-3">
        <h2 className="text-xl font-black">Classement</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-gray-500 uppercase">
            <tr>
              <th className="py-2">Rang</th>
              <th>{game.mode === "team" ? "Équipe" : "Joueur"}</th>
              <th>Bonnes réponses</th>
              <th>Sans réponse</th>
              <th className="text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            {playerStats.map((p, i) => (
              <tr key={p.id} className="border-t">
                <td className="py-2 font-bold">{p.rank ?? i + 1}</td>
                <td>
                  {p.nickname}
                  {p.members.length > 0 && (
                    <span className="block text-xs text-gray-500">{p.members.join(", ")}</span>
                  )}
                </td>
                <td>
                  {p.correct}/{game.questions.length}
                </td>
                <td>{p.unanswered}</td>
                <td className="text-right font-black">{p.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-black">Questions</h2>
        {perQuestion.map(({ q, index, answered, correct, distribution, avgTime }) => {
          const pct = answered ? Math.round((correct / answered) * 100) : 0;
          return (
            <div key={index} className="card space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-500">
                <span>Question {index + 1}</span>
                <span className="rounded bg-gray-100 px-2 py-0.5">{q.timeLimit} s</span>
                <span className="rounded bg-gray-100 px-2 py-0.5">{POINTS_LABELS[q.points]}</span>
                <span
                  className={`ml-auto rounded px-2 py-0.5 text-white ${pct >= 50 ? "bg-answer-green" : "bg-answer-red"}`}
                >
                  {pct} % de bonnes réponses
                </span>
              </div>
              <p className="text-lg font-bold">{q.text}</p>
              <ul className="space-y-1">
                {q.choices.map((c, i) => {
                  const n = distribution[i];
                  const width = answered ? (n / answered) * 100 : 0;
                  return (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <span
                        className="rounded p-1 text-white"
                        style={{ background: SHAPE_COLORS[SHAPES[i]] }}
                      >
                        <ShapeIcon shape={SHAPES[i]} className="h-3 w-3" />
                      </span>
                      <span className={`w-56 truncate ${c.isCorrect ? "font-bold" : ""}`}>
                        {c.text} {c.isCorrect && "✔"}
                      </span>
                      <span className="h-3 flex-1 overflow-hidden rounded bg-gray-100">
                        <span
                          className="block h-full"
                          style={{ width: `${width}%`, background: SHAPE_COLORS[SHAPES[i]] }}
                        />
                      </span>
                      <span className="w-8 text-right">{n}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-gray-500">
                {answered}/{playerCount} réponses · temps moyen {avgTime.toFixed(1)} s
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card text-center">
      <p className="text-brand text-3xl font-black">{value}</p>
      <p className="text-sm font-semibold text-gray-500">{label}</p>
    </div>
  );
}
