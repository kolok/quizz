"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveQuiz } from "@/app/actions/quizzes";
import type { EditableQuiz } from "@/lib/quizzes";
import {
  POINTS_LABELS,
  SHAPES,
  SHAPE_COLORS,
  TIME_LIMITS,
  type PointsType,
} from "@/lib/game-types";
import { ShapeIcon } from "@/components/ShapeIcon";

type Question = EditableQuiz["questions"][number];

const emptyQuestion = (): Question => ({
  text: "",
  timeLimit: 20,
  points: "standard",
  choices: [
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
  ],
});

const trueFalseQuestion = (): Question => ({
  text: "",
  timeLimit: 20,
  points: "standard",
  choices: [
    { text: "Vrai", isCorrect: true },
    { text: "Faux", isCorrect: false },
  ],
});

export function QuizEditor({ initial }: { initial?: EditableQuiz }) {
  const router = useRouter();
  const [quiz, setQuiz] = useState<EditableQuiz>(
    initial ?? { title: "", description: "", isPublic: false, questions: [emptyQuestion()] },
  );
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const question = quiz.questions[selected];

  const updateQuestion = (patch: Partial<Question>) =>
    setQuiz((q) => ({
      ...q,
      questions: q.questions.map((item, i) => (i === selected ? { ...item, ...patch } : item)),
    }));

  const updateChoice = (index: number, patch: Partial<Question["choices"][number]>) =>
    updateQuestion({
      choices: question.choices.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    });

  const addQuestion = (factory: () => Question) => {
    setQuiz((q) => ({ ...q, questions: [...q.questions, factory()] }));
    setSelected(quiz.questions.length);
  };

  const removeQuestion = (index: number) => {
    if (quiz.questions.length === 1) return;
    setQuiz((q) => ({ ...q, questions: q.questions.filter((_, i) => i !== index) }));
    setSelected((s) => Math.max(0, s >= index ? s - 1 : s));
  };

  const duplicateQuestion = (index: number) => {
    setQuiz((q) => {
      const copy = structuredClone(q.questions[index]);
      const questions = [...q.questions];
      questions.splice(index + 1, 0, copy);
      return { ...q, questions };
    });
    setSelected(index + 1);
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= quiz.questions.length) return;
    setQuiz((q) => {
      const questions = [...q.questions];
      [questions[index], questions[target]] = [questions[target], questions[index]];
      return { ...q, questions };
    });
    setSelected(target);
  };

  const save = () => {
    setError(null);
    startTransition(async () => {
      const res = await saveQuiz(quiz);
      if ("error" in res) setError(res.error);
      else router.push(`/quizzes/${res.id}`);
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <div className="card flex flex-wrap items-end gap-4">
        <label className="min-w-64 flex-1 space-y-1">
          <span className="text-sm font-semibold">Titre du quiz</span>
          <input
            className="input text-lg font-bold"
            value={quiz.title}
            maxLength={120}
            placeholder="Ex. : Capitales du monde"
            onChange={(e) => setQuiz({ ...quiz, title: e.target.value })}
          />
        </label>
        <label className="min-w-64 flex-[2] space-y-1">
          <span className="text-sm font-semibold">Description</span>
          <input
            className="input"
            value={quiz.description}
            maxLength={500}
            onChange={(e) => setQuiz({ ...quiz, description: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="accent-brand h-5 w-5"
            checked={quiz.isPublic}
            onChange={(e) => setQuiz({ ...quiz, isPublic: e.target.checked })}
          />
          Visible dans Découvrir
        </label>
        <button className="btn-success" onClick={save} disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>

      {error && <p className="text-answer-red rounded bg-red-50 p-3 font-semibold">{error}</p>}

      <div className="grid gap-4 md:grid-cols-[240px_1fr]">
        <aside className="space-y-2">
          <ol className="space-y-2">
            {quiz.questions.map((q, i) => (
              <li key={i}>
                <button
                  onClick={() => setSelected(i)}
                  className={`w-full rounded-md border-2 bg-white p-2 text-left text-sm ${
                    i === selected ? "border-brand" : "border-transparent"
                  }`}
                >
                  <span className="block text-xs font-bold text-gray-500">
                    {i + 1}. Quiz · {q.timeLimit} s
                  </span>
                  <span className="line-clamp-2 font-semibold">
                    {q.text || <em className="text-gray-400">Sans intitulé</em>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <button className="btn-primary w-full" onClick={() => addQuestion(emptyQuestion)}>
            + Question
          </button>
          <button className="btn-secondary w-full" onClick={() => addQuestion(trueFalseQuestion)}>
            + Vrai ou faux
          </button>
        </aside>

        {question && (
          <section className="card space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-gray-500">Question {selected + 1}</span>
              <label className="flex items-center gap-2 text-sm font-semibold">
                Temps
                <select
                  className="input w-auto py-1"
                  value={question.timeLimit}
                  onChange={(e) => updateQuestion({ timeLimit: Number(e.target.value) })}
                >
                  {TIME_LIMITS.map((t) => (
                    <option key={t} value={t}>
                      {t < 60 ? `${t} secondes` : `${t / 60} minute${t > 60 ? "s" : ""}`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold">
                Points
                <select
                  className="input w-auto py-1"
                  value={question.points}
                  onChange={(e) => updateQuestion({ points: e.target.value as PointsType })}
                >
                  {(Object.keys(POINTS_LABELS) as PointsType[]).map((p) => (
                    <option key={p} value={p}>
                      {POINTS_LABELS[p]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="ml-auto flex gap-1">
                <button
                  className="btn-secondary px-2 py-1"
                  title="Monter"
                  onClick={() => move(selected, -1)}
                >
                  ↑
                </button>
                <button
                  className="btn-secondary px-2 py-1"
                  title="Descendre"
                  onClick={() => move(selected, 1)}
                >
                  ↓
                </button>
                <button
                  className="btn-secondary px-2 py-1 text-sm"
                  onClick={() => duplicateQuestion(selected)}
                >
                  Dupliquer
                </button>
                <button
                  className="btn-danger px-2 py-1 text-sm"
                  onClick={() => removeQuestion(selected)}
                  disabled={quiz.questions.length === 1}
                >
                  Supprimer
                </button>
              </div>
            </div>

            <textarea
              className="input min-h-24 text-center text-xl font-bold"
              placeholder="Saisissez votre question"
              aria-label="Intitulé de la question"
              maxLength={300}
              value={question.text}
              onChange={(e) => updateQuestion({ text: e.target.value })}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              {question.choices.map((choice, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 rounded-md p-2 text-white"
                  style={{ background: SHAPE_COLORS[SHAPES[i]] }}
                >
                  <ShapeIcon shape={SHAPES[i]} className="h-7 w-7 shrink-0" />
                  <input
                    className="min-w-0 flex-1 rounded bg-white/95 px-2 py-2 font-semibold text-gray-900 outline-none"
                    placeholder={`Réponse ${i + 1}${i >= 2 ? " (facultatif)" : ""}`}
                    maxLength={120}
                    value={choice.text}
                    onChange={(e) => updateChoice(i, { text: e.target.value })}
                  />
                  <button
                    type="button"
                    title={choice.isCorrect ? "Bonne réponse" : "Marquer comme bonne réponse"}
                    aria-pressed={choice.isCorrect}
                    onClick={() => updateChoice(i, { isCorrect: !choice.isCorrect })}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-4 border-white text-lg font-black ${
                      choice.isCorrect ? "bg-answer-green" : "bg-transparent"
                    }`}
                  >
                    {choice.isCorrect ? "✔" : ""}
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2 text-sm">
              {question.choices.length < 4 && (
                <button
                  className="btn-secondary text-sm"
                  onClick={() =>
                    updateQuestion({
                      choices: [...question.choices, { text: "", isCorrect: false }],
                    })
                  }
                >
                  + Ajouter une réponse
                </button>
              )}
              {question.choices.length > 2 && (
                <button
                  className="btn-secondary text-sm"
                  onClick={() => updateQuestion({ choices: question.choices.slice(0, -1) })}
                >
                  − Retirer la dernière réponse
                </button>
              )}
              <p className="ml-auto self-center text-gray-500">Cochez la ou les bonnes réponses.</p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
