"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { emitWithAck } from "@/lib/socket-client";
import { getSound } from "@/lib/sound";
import {
  DEFAULT_OPTIONS,
  MODE_LABELS,
  type Ack,
  type GameMode,
  type GameOptions,
} from "@/lib/game-types";
import { THEMES, type ThemeId } from "@/lib/themes";

const TOGGLES: {
  key: keyof Pick<
    GameOptions,
    "showQuestionOnDevices" | "nicknameGenerator" | "twoStepJoin" | "music"
  >;
  label: string;
  help: string;
}[] = [
  {
    key: "showQuestionOnDevices",
    label: "Afficher les questions sur les appareils",
    help: "La question et les réponses apparaissent aussi sur l'écran des joueurs. Utile à distance.",
  },
  {
    key: "nicknameGenerator",
    label: "Générateur de pseudos",
    help: "Les joueurs reçoivent un pseudo amusant attribué au hasard, contre les noms déplacés.",
  },
  {
    key: "twoStepJoin",
    label: "Connexion en deux étapes",
    help: "Après le PIN, les joueurs reproduisent un motif de formes affiché sur l'écran, contre les intrus.",
  },
  {
    key: "music",
    label: "Musique",
    help: "Musique d'ambiance et effets sonores sur l'écran de l'animateur.",
  },
];

export function HostSetup({
  quizId,
  title,
  questionCount,
}: {
  quizId: string;
  title: string;
  questionCount: number;
}) {
  const router = useRouter();
  const [options, setOptions] = useState<GameOptions>(DEFAULT_OPTIONS);
  const [showSettings, setShowSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const launch = async () => {
    setPending(true);
    setError(null);
    if (options.music) getSound().unlock(); // needs a user gesture
    const res = await emitWithAck<Ack<{ pin: string }>>("host:create", { quizId, options });
    if (res.ok) router.push(`/live/${res.pin}`);
    else {
      setError(res.error);
      setPending(false);
    }
  };

  return (
    <div
      className="min-h-[calc(100vh-64px)] p-4 text-white"
      style={{ background: THEMES[options.theme].background }}
    >
      <div className="mx-auto max-w-4xl space-y-6 py-8">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <p className="text-sm font-semibold text-white/70 uppercase">Jouer en direct</p>
            <h1 className="text-3xl font-black">{title}</h1>
            <p className="text-white/80">{questionCount} questions</p>
          </div>
          <button
            className="btn bg-white/15 text-white hover:bg-white/25"
            onClick={() => setShowSettings((s) => !s)}
            aria-expanded={showSettings}
            title="Options de la partie"
          >
            <span className="text-xl">⚙</span> Options
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {(Object.keys(MODE_LABELS) as GameMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setOptions({ ...options, mode })}
              className={`rounded-lg p-5 text-left transition ${
                options.mode === mode
                  ? "ring-answer-yellow bg-white text-gray-900 shadow-xl ring-4"
                  : "bg-black/20 hover:bg-black/30"
              }`}
            >
              <span className="text-xl font-black">{MODE_LABELS[mode].label}</span>
              <p
                className={`mt-2 text-sm ${options.mode === mode ? "text-gray-600" : "text-white/80"}`}
              >
                {MODE_LABELS[mode].description}
              </p>
            </button>
          ))}
        </div>

        {showSettings && (
          <div className="card animate-fade-up space-y-5 text-gray-900">
            <h2 className="text-xl font-black">Options de la partie</h2>
            {TOGGLES.map((t) => (
              <label key={t.key} className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="accent-brand mt-1 h-5 w-5"
                  checked={options[t.key]}
                  onChange={(e) => setOptions({ ...options, [t.key]: e.target.checked })}
                />
                <span>
                  <span className="font-bold">{t.label}</span>
                  <span className="block text-sm text-gray-600">{t.help}</span>
                </span>
              </label>
            ))}
            <div>
              <p className="mb-2 font-bold">Thème</p>
              <div className="flex flex-wrap gap-3">
                {(Object.keys(THEMES) as ThemeId[]).map((id) => (
                  <button
                    key={id}
                    onClick={() => setOptions({ ...options, theme: id })}
                    className={`flex flex-col items-center gap-1 text-xs font-semibold ${options.theme === id ? "text-brand" : "text-gray-600"}`}
                  >
                    <span
                      className={`h-12 w-20 rounded-md ${options.theme === id ? "ring-brand ring-4 ring-offset-2" : ""}`}
                      style={{ background: THEMES[id].background }}
                    />
                    {THEMES[id].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {error && <p className="text-answer-red rounded bg-white p-3 font-semibold">{error}</p>}

        <div className="flex justify-end">
          <button
            onClick={launch}
            disabled={pending}
            className="btn bg-white px-8 py-4 text-xl text-gray-900 shadow-[0_5px_0_rgba(0,0,0,0.3)]"
          >
            {pending ? "Création…" : "Lancer la partie"}
          </button>
        </div>
      </div>
    </div>
  );
}
