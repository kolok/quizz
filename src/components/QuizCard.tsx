import Link from "next/link";

const PALETTE = ["#46178f", "#1368ce", "#26890c", "#e21b3c", "#d89e00", "#0aa3a3"];

export function QuizCard({
  quiz,
}: {
  quiz: {
    id: string;
    title: string;
    description: string;
    questionCount: number;
    playCount: number;
    ownerName?: string;
    isPublic?: boolean;
  };
}) {
  const color = PALETTE[parseInt(quiz.id.slice(0, 2), 16) % PALETTE.length];
  return (
    <Link
      href={`/quizzes/${quiz.id}`}
      className="group overflow-hidden rounded-lg bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex h-24 items-end p-3 text-white" style={{ background: color }}>
        <span className="rounded bg-black/30 px-2 py-0.5 text-xs font-bold">
          {quiz.questionCount} questions
        </span>
        {quiz.isPublic !== undefined && (
          <span className="ml-auto rounded bg-black/30 px-2 py-0.5 text-xs font-bold">
            {quiz.isPublic ? "Public" : "Privé"}
          </span>
        )}
      </div>
      <div className="space-y-1 p-3">
        <h3 className="group-hover:text-brand line-clamp-1 font-bold">{quiz.title}</h3>
        {quiz.description && (
          <p className="line-clamp-2 text-sm text-gray-600">{quiz.description}</p>
        )}
        <p className="text-xs text-gray-500">
          {quiz.ownerName ? `${quiz.ownerName} · ` : ""}
          {quiz.playCount} partie{quiz.playCount > 1 ? "s" : ""}
        </p>
      </div>
    </Link>
  );
}
