import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { MODE_LABELS } from "@/lib/game-types";

const STATUS = { running: "En cours", finished: "Terminée", abandoned: "Interrompue" } as const;

export default async function ReportsPage() {
  const user = await requireUser("/reports");
  const rows = await db
    .select({
      id: schema.games.id,
      quizTitle: schema.games.quizTitle,
      mode: schema.games.mode,
      status: schema.games.status,
      startedAt: schema.games.startedAt,
      players: count(schema.gamePlayers.id),
    })
    .from(schema.games)
    .leftJoin(schema.gamePlayers, eq(schema.gamePlayers.gameId, schema.games.id))
    .where(eq(schema.games.hostId, user.id))
    .groupBy(schema.games.id)
    .orderBy(desc(schema.games.startedAt))
    .limit(100);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <h1 className="text-3xl font-black">Rapports</h1>
      {rows.length === 0 ? (
        <p className="card text-center text-gray-600">Aucune partie animée pour l&apos;instant.</p>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-gray-50 text-xs text-gray-500 uppercase">
              <tr>
                <th className="px-4 py-3">Quiz</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Joueurs</th>
                <th className="px-4 py-3">Statut</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g) => (
                <tr key={g.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3 font-semibold">
                    <Link href={`/reports/${g.id}`} className="text-brand hover:underline">
                      {g.quizTitle}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {g.startedAt.toLocaleString("fr-FR", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </td>
                  <td className="px-4 py-3">{MODE_LABELS[g.mode].label}</td>
                  <td className="px-4 py-3">{g.players}</td>
                  <td className="px-4 py-3">{STATUS[g.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
