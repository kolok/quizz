"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { emitWithAck, getSocket } from "@/lib/socket-client";
import { getSound } from "@/lib/sound";
import { useCountdown } from "@/lib/use-countdown";
import { getTheme } from "@/lib/themes";
import {
  MODE_LABELS,
  POINTS_LABELS,
  SHAPES,
  SHAPE_COLORS,
  type Ack,
  type HostState,
  type RankedPlayer,
} from "@/lib/game-types";
import { ShapeIcon, SHAPE_NAMES } from "@/components/ShapeIcon";

const formatPin = (pin: string) => `${pin.slice(0, 3)} ${pin.slice(3)}`;

export function HostScreen({ pin }: { pin: string }) {
  const [state, setState] = useState<HostState | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const socket = getSocket();
    const attach = async () => {
      const res = await emitWithAck<Ack>("host:attach", { pin });
      if (!res.ok) setClosed(res.error);
    };
    const onState = (s: HostState) => setState(s);
    const onClosed = ({ reason }: { reason: string }) => setClosed(reason);
    socket.on("host:state", onState);
    socket.on("game:closed", onClosed);
    socket.on("connect", attach);
    if (socket.connected) void attach();
    return () => {
      socket.off("host:state", onState);
      socket.off("game:closed", onClosed);
      socket.off("connect", attach);
      getSound().stop();
    };
  }, [pin]);

  useHostSounds(state, muted);

  if (closed) {
    return (
      <Screen theme="violet">
        <div className="m-auto space-y-4 text-center">
          <p className="text-3xl font-black">{closed}</p>
          <Link href="/quizzes" className="btn-secondary">
            Retour à mes quiz
          </Link>
        </div>
      </Screen>
    );
  }
  if (!state) {
    return (
      <Screen theme="violet">
        <p className="m-auto text-2xl font-bold">Connexion…</p>
      </Screen>
    );
  }

  const send = (event: string, payload?: unknown) => getSocket().emit(event, payload);

  return (
    <Screen theme={state.options.theme}>
      {state.phase === "lobby" && <Lobby state={state} send={send} />}
      {state.phase === "intro" && <Intro state={state} send={send} />}
      {state.phase === "question" && <QuestionView state={state} send={send} />}
      {state.phase === "result" && <ResultView state={state} send={send} />}
      {state.phase === "leaderboard" && <Leaderboard state={state} send={send} />}
      {state.phase === "podium" && <Podium state={state} />}

      <footer className="flex items-center gap-3 bg-black/25 px-4 py-2 text-sm font-semibold">
        <span>
          PIN : <span className="font-black tracking-wider">{formatPin(state.pin)}</span>
        </span>
        <span className="text-white/70">{MODE_LABELS[state.options.mode].label}</span>
        {state.phase !== "lobby" && state.phase !== "podium" && (
          <span className="text-white/70">
            Question {state.questionIndex + 1}/{state.totalQuestions}
          </span>
        )}
        <div className="ml-auto flex gap-2">
          {state.options.music && (
            <button
              className="rounded bg-white/15 px-3 py-1 hover:bg-white/25"
              onClick={() => {
                getSound().unlock();
                setMuted((m) => !m);
              }}
            >
              {muted ? "🔇 Son coupé" : "🔊 Son"}
            </button>
          )}
          <button
            className="rounded bg-white/15 px-3 py-1 hover:bg-white/25"
            onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
          >
            ⛶ Plein écran
          </button>
          {state.phase !== "podium" && (
            <button
              className="hover:bg-answer-red rounded bg-white/15 px-3 py-1"
              onClick={() => confirm("Terminer la partie maintenant ?") && send("host:close")}
            >
              Fermer
            </button>
          )}
        </div>
      </footer>
    </Screen>
  );
}

function useHostSounds(state: HostState | null, muted: boolean) {
  const prev = useRef<{ phase?: string; players: number }>({ players: 0 });
  useEffect(() => {
    const sound = getSound();
    sound.setMuted(muted);
  }, [muted]);
  useEffect(() => {
    if (!state || !state.options.music) return;
    const sound = getSound();
    const { phase } = state;
    if (phase !== prev.current.phase) {
      if (phase === "lobby") sound.loop("lobby");
      else if (phase === "intro" || phase === "question") sound.loop("question");
      else {
        sound.stop();
        if (phase === "result") sound.effect("gong");
        if (phase === "leaderboard") sound.effect("reveal");
        if (phase === "podium") sound.effect("podium");
      }
    }
    if (phase === "lobby" && state.players.length > prev.current.players) sound.effect("join");
    prev.current = { phase, players: state.players.length };
  }, [state]);
}

type ViewProps = { state: HostState; send: (event: string, payload?: unknown) => void };

function Screen({ theme, children }: { theme: string; children: React.ReactNode }) {
  return (
    <div
      className="flex min-h-screen flex-col text-white"
      style={{ background: getTheme(theme).background }}
    >
      {children}
    </div>
  );
}

function NextButton({ onClick, label = "Suivant" }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      className="btn bg-white px-6 py-3 text-lg text-gray-900 shadow-[0_4px_0_rgba(0,0,0,0.3)]"
    >
      {label}
    </button>
  );
}

/* --------------------------------- Lobby --------------------------------- */

function Lobby({ state, send }: ViewProps) {
  const [qr, setQr] = useState<string | null>(null);
  const [joinUrl, setJoinUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = `${window.location.origin}/play?pin=${state.pin}`;
    QRCode.toDataURL(url, { margin: 1, width: 360 })
      .then(setQr)
      .catch(() => setQr(null))
      .finally(() => setJoinUrl(`${window.location.host}/play`));
  }, [state.pin]);

  const start = async () => {
    setError(null);
    const res = await emitWithAck<Ack>("host:start");
    if (!res.ok) setError(res.error);
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-stretch justify-center gap-4 p-6">
        <div className="flex items-center gap-6 rounded-lg bg-white px-8 py-5 text-gray-900 shadow-xl">
          <div>
            <p className="text-lg font-bold">Rejoignez la partie sur</p>
            <p className="text-brand text-2xl font-black">{joinUrl}</p>
          </div>
          <div className="border-l-2 pl-6">
            <p className="text-lg font-bold">Code PIN :</p>
            <p className="text-6xl font-black tracking-wider">{formatPin(state.pin)}</p>
          </div>
        </div>
        {qr && (
          <div className="rounded-lg bg-white p-2 shadow-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR code pour rejoindre la partie" className="h-36 w-36" />
          </div>
        )}
        {state.twoStepPattern && (
          <div className="rounded-lg bg-white p-4 text-center text-gray-900 shadow-xl">
            <p className="mb-2 text-sm font-bold">Motif de connexion</p>
            <div className="flex gap-2">
              {state.twoStepPattern.map((shape, i) => (
                <span
                  key={i}
                  className="flex h-14 w-14 items-center justify-center rounded-md text-white"
                  style={{ background: SHAPE_COLORS[shape] }}
                  title={SHAPE_NAMES[shape]}
                >
                  <ShapeIcon shape={shape} className="h-8 w-8" />
                </span>
              ))}
            </div>
            <button
              className="text-brand mt-2 text-xs font-semibold underline"
              onClick={() => send("host:new-pattern")}
            >
              Nouveau motif
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 px-8">
        <span className="rounded-md bg-black/30 px-4 py-2 text-xl font-black">
          👤 {state.players.length}
        </span>
        <h1 className="flex-1 text-center text-3xl font-black">{state.quizTitle}</h1>
        <div className="text-right">
          <NextButton onClick={start} label="Commencer" />
          {error && (
            <p className="text-answer-red mt-2 rounded bg-white px-2 py-1 text-sm font-semibold">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-wrap content-start justify-center gap-3 p-8">
        {state.players.length === 0 && (
          <p className="mt-10 animate-pulse text-2xl font-bold text-white/80">
            En attente des joueurs…
          </p>
        )}
        {state.players.map((p) => (
          <button
            key={p.id}
            onClick={() =>
              confirm(`Exclure ${p.nickname} ?`) && send("host:kick", { playerId: p.id })
            }
            title="Cliquer pour exclure ce joueur"
            className={`animate-pop-in hover:bg-answer-red rounded-md bg-black/30 px-4 py-2 text-xl font-bold transition hover:line-through ${
              p.connected ? "" : "opacity-50"
            }`}
          >
            {p.nickname}
            {p.members.length > 0 && (
              <span className="block text-xs font-normal text-white/80">
                {p.members.join(", ")}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------- Intro --------------------------------- */

function TimeBar({
  remainingMs,
  durationMs,
  phaseKey,
}: {
  remainingMs: number;
  durationMs: number;
  phaseKey: string;
}) {
  return (
    <div className="h-3 w-full overflow-hidden bg-black/20">
      <div
        key={phaseKey}
        className="h-full origin-left bg-white"
        style={{
          transform: `scaleX(${durationMs ? remainingMs / durationMs : 0})`,
          animation: `shrink ${remainingMs}ms linear forwards`,
        }}
      />
    </div>
  );
}

function Intro({ state, send }: ViewProps) {
  const q = state.question!;
  const remaining = useCountdown(state.remainingMs, `intro-${state.questionIndex}`);
  return (
    <div className="flex flex-1 flex-col">
      <TimeBar
        remainingMs={state.remainingMs}
        durationMs={state.phaseDurationMs}
        phaseKey={`intro-${state.questionIndex}`}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
        <p className="rounded-full bg-black/25 px-4 py-1 font-bold">
          Question {state.questionIndex + 1} sur {state.totalQuestions}
          {q.points !== "standard" && ` · ${POINTS_LABELS[q.points]}`}
        </p>
        <h2 className="animate-pop-in max-w-5xl rounded-lg bg-white px-10 py-8 text-5xl font-black text-gray-900 shadow-xl">
          {q.text}
        </h2>
        {state.options.mode === "team" && (
          <p className="text-2xl font-bold">
            🗣 Concertation en équipe… {Math.ceil(remaining / 1000)} s
          </p>
        )}
      </div>
      <div className="flex justify-end p-4">
        <button
          className="text-sm font-semibold text-white/80 underline"
          onClick={() => send("host:next")}
        >
          Afficher les réponses
        </button>
      </div>
    </div>
  );
}

/* -------------------------------- Question ------------------------------- */

function AnswerTiles({ state, reveal }: { state: HostState; reveal: boolean }) {
  const q = state.question!;
  return (
    <div className="grid grid-cols-2 gap-3 p-4">
      {q.choices.map((c, i) => {
        const shape = SHAPES[i];
        const dim = reveal && !c.isCorrect;
        return (
          <div
            key={i}
            className={`flex min-h-24 items-center gap-4 rounded-md px-6 py-4 text-3xl font-bold shadow-[0_4px_0_rgba(0,0,0,0.25)] transition ${dim ? "opacity-30" : ""}`}
            style={{ background: SHAPE_COLORS[shape] }}
          >
            <ShapeIcon shape={shape} className="h-10 w-10 shrink-0" />
            <span className="flex-1">{c.text}</span>
            {reveal && c.isCorrect && <span className="text-4xl">✔</span>}
          </div>
        );
      })}
    </div>
  );
}

function QuestionView({ state, send }: ViewProps) {
  const q = state.question!;
  const remaining = useCountdown(state.remainingMs, `question-${state.questionIndex}`);
  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-white px-8 py-6 text-center text-gray-900 shadow">
        <h2 className="text-4xl font-black">{q.text}</h2>
      </div>
      <div className="flex flex-1 items-center justify-between px-8">
        <div className="bg-brand flex h-28 w-28 items-center justify-center rounded-full text-5xl font-black shadow-xl">
          {Math.ceil(remaining / 1000)}
        </div>
        {q.points !== "standard" && (
          <span className="bg-answer-yellow rounded-full px-4 py-2 text-xl font-black">
            {POINTS_LABELS[q.points]}
          </span>
        )}
        <div className="flex flex-col items-center gap-2">
          <span className="text-5xl font-black">{state.answeredCount}</span>
          <span className="font-bold">réponse{state.answeredCount > 1 ? "s" : ""}</span>
          <button
            className="rounded bg-white/20 px-3 py-1 text-sm font-semibold hover:bg-white/30"
            onClick={() => send("host:next")}
          >
            Passer
          </button>
        </div>
      </div>
      <AnswerTiles state={state} reveal={false} />
    </div>
  );
}

/* --------------------------------- Result -------------------------------- */

function ResultView({ state, send }: ViewProps) {
  const q = state.question!;
  const dist = state.distribution ?? [];
  const max = Math.max(1, ...dist);
  const total = dist.reduce((a, b) => a + b, 0);
  const isLast = state.questionIndex >= state.totalQuestions - 1;
  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-white px-8 py-6 text-center text-gray-900 shadow">
        <h2 className="text-4xl font-black">{q.text}</h2>
      </div>
      <div className="flex flex-1 items-end justify-center gap-8 px-8 pt-6">
        {dist.map((count, i) => {
          const shape = SHAPES[i];
          const correct = q.choices[i]?.isCorrect;
          return (
            <div
              key={i}
              className={`flex w-28 flex-col items-center gap-1 ${correct ? "" : "opacity-50"}`}
            >
              <span className="text-2xl font-black">
                {correct && "✔ "}
                {count}
              </span>
              <div
                className="animate-rise w-full rounded-t-md"
                style={{
                  height: `${Math.max(6, (count / max) * 220)}px`,
                  background: SHAPE_COLORS[shape],
                }}
              />
              <div
                className="flex w-full justify-center rounded-b-md py-1"
                style={{ background: SHAPE_COLORS[shape] }}
              >
                <ShapeIcon shape={shape} className="h-6 w-6" />
              </div>
            </div>
          );
        })}
      </div>
      <p className="py-2 text-center font-bold text-white/90">
        {total} réponse{total > 1 ? "s" : ""} sur {state.players.length} joueur
        {state.players.length > 1 ? "s" : ""}
      </p>
      <AnswerTiles state={state} reveal />
      <div className="flex justify-end px-4 pb-4">
        <NextButton
          onClick={() => send("host:next")}
          label={isLast ? "Voir le podium" : "Classement"}
        />
      </div>
    </div>
  );
}

/* ------------------------------ Leaderboard ------------------------------ */

function Leaderboard({ state, send }: ViewProps) {
  return (
    <div className="flex flex-1 flex-col items-center gap-6 p-8">
      <h2 className="rounded-lg bg-white px-10 py-4 text-4xl font-black text-gray-900 shadow">
        Classement
      </h2>
      <ol className="w-full max-w-3xl space-y-3">
        {state.leaderboard.map((p, i) => (
          <li
            key={p.id}
            className="animate-fade-up flex items-center gap-4 rounded-md bg-white px-6 py-4 text-2xl font-bold text-gray-900 shadow"
            style={{ animationDelay: `${i * 120}ms` }}
          >
            <span className="text-brand w-10 text-center font-black">{p.rank}</span>
            <span className="flex-1">
              {p.nickname}
              {p.members.length > 0 && (
                <span className="block text-sm font-normal text-gray-500">
                  {p.members.join(", ")}
                </span>
              )}
            </span>
            {p.delta > 0 && <span className="text-answer-green text-lg">+{p.delta}</span>}
            <span className="font-black">{p.score}</span>
          </li>
        ))}
      </ol>
      <div className="mt-auto self-end">
        <NextButton onClick={() => send("host:next")} label="Question suivante" />
      </div>
    </div>
  );
}

/* --------------------------------- Podium -------------------------------- */

const PODIUM_STYLE = [
  { place: 1, height: "h-80", color: "#d89e00", delay: 3200, medal: "🥇" },
  { place: 2, height: "h-60", color: "#9ca3af", delay: 1800, medal: "🥈" },
  { place: 3, height: "h-44", color: "#b45309", delay: 400, medal: "🥉" },
];

function Podium({ state }: { state: HostState }) {
  const order = [1, 0, 2]; // 2nd, 1st, 3rd from left to right
  return (
    <div className="flex flex-1 flex-col items-center gap-4 p-8">
      <h2 className="rounded-lg bg-white px-10 py-4 text-4xl font-black text-gray-900 shadow">
        {state.quizTitle}
      </h2>
      <div className="flex flex-1 items-end justify-center gap-4">
        {order.map((idx) => {
          const p: RankedPlayer | undefined = state.podium[idx];
          const style = PODIUM_STYLE[idx];
          if (!p) return <div key={idx} className="w-56" />;
          return (
            <div key={idx} className="flex w-56 flex-col items-center gap-2 overflow-hidden">
              <div
                className="animate-pop-in text-center"
                style={{ animationDelay: `${style.delay + 700}ms` }}
              >
                <p className="text-2xl font-black">{p.nickname}</p>
                <p className="font-bold text-white/90">{p.score} points</p>
              </div>
              <div
                className={`animate-rise flex w-full ${style.height} flex-col items-center justify-start rounded-t-lg pt-4 shadow-2xl`}
                style={{ background: style.color, animationDelay: `${style.delay}ms` }}
              >
                <span className="text-6xl">{style.medal}</span>
                <span className="text-5xl font-black">{style.place}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-3">
        {state.gameId && (
          <Link href={`/reports/${state.gameId}`} className="btn bg-white text-gray-900">
            Voir le rapport
          </Link>
        )}
        <Link href={`/quizzes/${state.quizId}/host`} className="btn bg-white text-gray-900">
          Rejouer
        </Link>
        <Link href="/discover" className="btn bg-white/20 text-white">
          Un autre quiz
        </Link>
      </div>
    </div>
  );
}
