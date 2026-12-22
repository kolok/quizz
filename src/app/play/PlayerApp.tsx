"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { emitWithAck, getSocket } from "@/lib/socket-client";
import { useCountdown } from "@/lib/use-countdown";
import { getTheme } from "@/lib/themes";
import {
  SHAPES,
  SHAPE_COLORS,
  POINTS_LABELS,
  type Ack,
  type JoinInfo,
  type PlayerState,
  type Shape,
} from "@/lib/game-types";
import { ShapeIcon, SHAPE_NAMES } from "@/components/ShapeIcon";

const STORAGE_KEY = "quizz:player";

type Saved = { pin: string; playerId: string; token: string };
type Step =
  | { name: "pin" }
  | { name: "pattern"; info: JoinInfo }
  | { name: "nickname"; info: JoinInfo; pattern: Shape[] }
  | { name: "playing" }
  | { name: "ended"; message: string };

function loadSaved(): Saved | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function PlayerApp({ initialPin }: { initialPin: string }) {
  const [pin, setPin] = useState(initialPin);
  const [step, setStep] = useState<Step>({ name: "pin" });
  const [state, setState] = useState<PlayerState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const end = useCallback((message: string) => {
    sessionStorage.removeItem(STORAGE_KEY);
    setState(null);
    setStep({ name: "ended", message });
  }, []);

  const checkPin = useCallback(async (value: string) => {
    setError(null);
    setBusy(true);
    const res = await emitWithAck<JoinInfo | { ok: false; error: string }>("player:check", {
      pin: value,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setStep(
      res.twoStep ? { name: "pattern", info: res } : { name: "nickname", info: res, pattern: [] },
    );
  }, []);

  const join = useCallback(
    async (info: JoinInfo, pattern: Shape[], nickname: string, members: string[]) => {
      setError(null);
      setBusy(true);
      const res = await emitWithAck<Ack<{ playerId: string; token: string }>>("player:join", {
        pin,
        nickname,
        members,
        pattern,
      });
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        if (info.twoStep && res.error.startsWith("Motif")) setStep({ name: "pattern", info });
        return;
      }
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ pin, playerId: res.playerId, token: res.token }),
      );
      setStep({ name: "playing" });
    },
    [pin],
  );

  // Socket wiring + automatic reconnection to the current game.
  useEffect(() => {
    const socket = getSocket();
    const rejoin = async () => {
      const saved = loadSaved();
      if (!saved || (initialPin && saved.pin !== initialPin)) return false;
      const res = await emitWithAck<Ack>("player:rejoin", saved);
      if (res.ok) {
        setPin(saved.pin);
        setStep({ name: "playing" });
        return true;
      }
      sessionStorage.removeItem(STORAGE_KEY);
      return false;
    };
    const onConnect = () => void rejoin();
    const onState = (s: PlayerState) => setState(s);
    const onKicked = () => end("L'animateur t'a retiré de la partie.");
    const onClosed = ({ reason }: { reason: string }) => end(reason);
    socket.on("connect", onConnect);
    socket.on("player:state", onState);
    socket.on("player:kicked", onKicked);
    socket.on("game:closed", onClosed);

    const init = async () => {
      if (await rejoin()) return;
      if (initialPin.length === 6) void checkPin(initialPin);
    };
    if (socket.connected) void init();
    else socket.once("connect", init);

    return () => {
      socket.off("connect", onConnect);
      socket.off("player:state", onState);
      socket.off("player:kicked", onKicked);
      socket.off("game:closed", onClosed);
      socket.off("connect", init);
    };
  }, [initialPin, checkPin, end]);

  const theme = getTheme(
    state?.theme ??
      (step.name === "pattern" || step.name === "nickname" ? step.info.theme : "violet"),
  );

  if (step.name === "playing" && state) return <Game state={state} />;

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-6 p-4 text-white"
      style={{ background: theme.background }}
    >
      <Link href="/" className="text-5xl font-black">
        Quizz<span className="text-answer-yellow">!</span>
      </Link>

      {step.name === "pin" && (
        <form
          className="w-full max-w-sm space-y-3 rounded-lg bg-white p-5 text-gray-900 shadow-xl"
          onSubmit={(e) => {
            e.preventDefault();
            void checkPin(pin);
          }}
        >
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoFocus
            placeholder="Code PIN"
            aria-label="Code PIN de la partie"
            className="input text-center text-2xl font-bold tracking-widest"
          />
          <button
            className="btn w-full bg-gray-900 py-3 text-lg text-white"
            disabled={pin.length !== 6 || busy}
          >
            Entrer
          </button>
        </form>
      )}

      {step.name === "pattern" && (
        <PatternStep onSubmit={(p) => setStep({ name: "nickname", info: step.info, pattern: p })} />
      )}

      {step.name === "nickname" && (
        <NicknameStep
          info={step.info}
          busy={busy}
          onSubmit={(nickname, members) => join(step.info, step.pattern, nickname, members)}
        />
      )}

      {step.name === "playing" && <p className="text-xl font-bold">Connexion…</p>}

      {step.name === "ended" && (
        <div className="space-y-4 text-center">
          <p className="text-2xl font-bold">{step.message}</p>
          <button
            className="btn-secondary"
            onClick={() => {
              setPin("");
              setStep({ name: "pin" });
            }}
          >
            Rejoindre une autre partie
          </button>
        </div>
      )}

      {error && (
        <p className="text-answer-red max-w-sm rounded bg-white px-3 py-2 text-center font-semibold">
          {error}
        </p>
      )}
    </div>
  );
}

/* ------------------------------ Join steps ------------------------------- */

function PatternStep({ onSubmit }: { onSubmit: (pattern: Shape[]) => void }) {
  const [pattern, setPattern] = useState<Shape[]>([]);
  const add = (s: Shape) => {
    const next = [...pattern, s];
    setPattern(next);
    if (next.length === 4) {
      onSubmit(next);
      setPattern([]);
    }
  };
  return (
    <div className="w-full max-w-sm space-y-4 text-center">
      <p className="text-lg font-bold">
        Reproduis le motif affiché sur l&apos;écran de l&apos;animateur
      </p>
      <div className="flex justify-center gap-2">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="flex h-12 w-12 items-center justify-center rounded-md border-2 border-white/60"
            style={{ background: pattern[i] ? SHAPE_COLORS[pattern[i]] : "transparent" }}
          >
            {pattern[i] && <ShapeIcon shape={pattern[i]} className="h-7 w-7" />}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {SHAPES.map((s) => (
          <button
            key={s}
            onClick={() => add(s)}
            aria-label={SHAPE_NAMES[s]}
            className="flex h-24 items-center justify-center rounded-md shadow-[0_4px_0_rgba(0,0,0,0.3)] active:translate-y-1"
            style={{ background: SHAPE_COLORS[s] }}
          >
            <ShapeIcon shape={s} className="h-12 w-12" />
          </button>
        ))}
      </div>
      {pattern.length > 0 && (
        <button className="text-sm font-semibold underline" onClick={() => setPattern([])}>
          Recommencer
        </button>
      )}
    </div>
  );
}

function NicknameStep({
  info,
  busy,
  onSubmit,
}: {
  info: JoinInfo;
  busy: boolean;
  onSubmit: (nickname: string, members: string[]) => void;
}) {
  const [nickname, setNickname] = useState("");
  const [members, setMembers] = useState<string[]>(["", ""]);
  const team = info.mode === "team";

  return (
    <form
      className="w-full max-w-sm space-y-3 rounded-lg bg-white p-5 text-gray-900 shadow-xl"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(nickname, members);
      }}
    >
      {info.nicknameGenerator ? (
        <p className="text-center font-semibold">
          Un pseudo va t&apos;être attribué automatiquement.
        </p>
      ) : (
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={20}
          autoFocus
          required
          placeholder={team ? "Nom de l'équipe" : "Pseudo"}
          aria-label={team ? "Nom de l'équipe" : "Pseudo"}
          className="input text-center text-xl font-bold"
        />
      )}
      {team && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-gray-600">Membres de l&apos;équipe</p>
          {members.map((m, i) => (
            <input
              key={i}
              value={m}
              maxLength={20}
              placeholder={`Joueur ${i + 1}`}
              className="input"
              onChange={(e) => setMembers(members.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
          {members.length < 6 && (
            <button
              type="button"
              className="text-brand text-sm font-semibold"
              onClick={() => setMembers([...members, ""])}
            >
              + Ajouter un membre
            </button>
          )}
        </div>
      )}
      <button className="btn w-full bg-gray-900 py-3 text-lg text-white" disabled={busy}>
        {info.nicknameGenerator ? "Rejoindre" : "C'est parti !"}
      </button>
    </form>
  );
}

/* ---------------------------------- Game --------------------------------- */

function Game({ state }: { state: PlayerState }) {
  const theme = getTheme(state.theme);
  let background = theme.background;
  if (state.phase === "result" && state.result) {
    background = state.result.correct ? "#26890c" : "#e21b3c";
  }
  return (
    <div className="flex min-h-screen flex-col text-white transition-colors" style={{ background }}>
      <header className="flex items-center gap-3 bg-black/20 px-4 py-2 font-bold">
        {state.questionIndex >= 0 && state.phase !== "podium" && (
          <span>
            {state.questionIndex + 1}/{state.totalQuestions}
          </span>
        )}
        <span className="mx-auto">PIN {state.pin}</span>
      </header>
      <main className="flex flex-1 flex-col">
        {state.phase === "lobby" && <PlayerLobby state={state} />}
        {state.phase === "intro" && <PlayerIntro state={state} />}
        {state.phase === "question" && <PlayerQuestion state={state} />}
        {state.phase === "result" && <PlayerResult state={state} />}
        {state.phase === "leaderboard" && <PlayerRank state={state} />}
        {state.phase === "podium" && <PlayerPodium state={state} />}
      </main>
      <footer className="flex items-center justify-between bg-white px-4 py-3 font-bold text-gray-900">
        <span className="truncate">{state.nickname}</span>
        <span className="rounded bg-gray-900 px-3 py-1 text-white">{state.score}</span>
      </footer>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      {children}
    </div>
  );
}

function PlayerLobby({ state }: { state: PlayerState }) {
  return (
    <Centered>
      <p className="text-3xl font-black">Tu es dans la partie !</p>
      <p className="text-lg">
        Vérifie que ton {state.mode === "team" ? "équipe apparaît" : "pseudo apparaît"} sur
        l&apos;écran.
      </p>
      <p className="animate-pop-in rounded-md bg-white px-6 py-3 text-2xl font-black text-gray-900">
        {state.nickname}
      </p>
      {state.members.length > 0 && <p className="text-white/80">{state.members.join(", ")}</p>}
      <p className="animate-pulse text-white/80">En attente du lancement…</p>
    </Centered>
  );
}

function PlayerIntro({ state }: { state: PlayerState }) {
  const remaining = useCountdown(state.remainingMs, `intro-${state.questionIndex}`);
  const q = state.question;
  return (
    <Centered>
      <p className="text-xl font-bold">Question {state.questionIndex + 1}</p>
      {q?.text && <p className="text-2xl font-black">{q.text}</p>}
      {q && q.points !== "standard" && (
        <span className="bg-answer-yellow rounded-full px-3 py-1 font-black">
          {POINTS_LABELS[q.points]}
        </span>
      )}
      <p className="text-lg">{state.mode === "team" ? "🗣 Concertez-vous !" : "Prépare-toi…"}</p>
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white text-4xl font-black text-gray-900">
        {Math.ceil(remaining / 1000)}
      </div>
    </Centered>
  );
}

function PlayerQuestion({ state }: { state: PlayerState }) {
  const [sending, setSending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remaining = useCountdown(state.remainingMs, `question-${state.questionIndex}`);
  const q = state.question!;
  const chosen = state.answeredChoice ?? sending;

  const answer = async (choice: number) => {
    if (chosen !== null) return;
    setSending(choice);
    navigator.vibrate?.(30);
    const res = await emitWithAck<Ack>("player:answer", { choice });
    if (!res.ok) {
      setError(res.error);
      setSending(null);
    }
  };

  if (chosen !== null) {
    return (
      <Centered>
        <span
          className="flex h-24 w-24 items-center justify-center rounded-md"
          style={{ background: SHAPE_COLORS[SHAPES[chosen]] }}
        >
          <ShapeIcon shape={SHAPES[chosen]} className="h-14 w-14" />
        </span>
        <p className="text-2xl font-black">Réponse envoyée !</p>
        <p className="animate-pulse">Voyons si tu as raison…</p>
      </Centered>
    );
  }

  const textual = q.choices.some((c) => c !== null);
  return (
    <div className="flex flex-1 flex-col gap-3 p-3">
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-black/30 px-3 py-1 font-black">
          {Math.ceil(remaining / 1000)} s
        </span>
        {error && (
          <span className="text-answer-red rounded bg-white px-2 py-1 text-sm font-semibold">
            {error}
          </span>
        )}
      </div>
      {q.text && (
        <p className="rounded-md bg-white p-3 text-center text-lg font-bold text-gray-900">
          {q.text}
        </p>
      )}
      <div className={`grid flex-1 gap-3 ${q.choices.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
        {q.choices.map((text, i) => (
          <button
            key={i}
            onClick={() => answer(i)}
            aria-label={text ?? SHAPE_NAMES[SHAPES[i]]}
            className={`flex items-center justify-center gap-3 rounded-md p-4 shadow-[0_5px_0_rgba(0,0,0,0.3)] active:translate-y-1 ${textual ? "flex-col" : ""}`}
            style={{ background: SHAPE_COLORS[SHAPES[i]] }}
          >
            <ShapeIcon shape={SHAPES[i]} className={textual ? "h-10 w-10" : "h-20 w-20"} />
            {text && <span className="text-lg font-bold">{text}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function PlayerResult({ state }: { state: PlayerState }) {
  const r = state.result!;
  return (
    <Centered>
      <p className="animate-pop-in text-4xl font-black">
        {!r.answered ? "⏱ Temps écoulé" : r.correct ? "✔ Correct" : "✘ Incorrect"}
      </p>
      {r.correct && r.points > 0 && (
        <p className="animate-fade-up rounded-md bg-black/25 px-6 py-3 text-3xl font-black">
          + {r.points}
        </p>
      )}
      {r.correct && r.points === 0 && (
        <p className="text-lg">Cette question ne rapportait pas de points.</p>
      )}
      {!r.correct && (
        <div className="flex items-center gap-2">
          <span>Bonne réponse :</span>
          {r.correctChoices.map((c) => (
            <span key={c} className="rounded p-1" style={{ background: SHAPE_COLORS[SHAPES[c]] }}>
              <ShapeIcon shape={SHAPES[c]} className="h-6 w-6" />
            </span>
          ))}
        </div>
      )}
      <p className="text-xl font-bold">
        {state.rank === 1 ? "Tu es en tête !" : `Tu es ${state.rank}e`}
      </p>
      {state.behind && (
        <p className="text-white/90">
          À {state.behind.gap} points de {state.behind.nickname}
        </p>
      )}
    </Centered>
  );
}

function PlayerRank({ state }: { state: PlayerState }) {
  return (
    <Centered>
      <p className="text-6xl font-black">
        {state.rank}
        {state.rank === 1 ? "er" : "e"}
      </p>
      <p className="text-xl">sur {state.totalPlayers}</p>
      <p className="text-2xl font-bold">{state.score} points</p>
      {state.behind && (
        <p className="text-white/90">
          À {state.behind.gap} points de {state.behind.nickname}
        </p>
      )}
      <p className="animate-pulse text-white/80">Regarde l&apos;écran…</p>
    </Centered>
  );
}

function PlayerPodium({ state }: { state: PlayerState }) {
  const medals = ["🥇", "🥈", "🥉"];
  return (
    <Centered>
      {state.rank <= 3 ? (
        <>
          <p className="animate-pop-in text-8xl">{medals[state.rank - 1]}</p>
          <p className="text-3xl font-black">
            {state.rank === 1 ? "Victoire !" : `${state.rank}e place !`}
          </p>
        </>
      ) : (
        <p className="text-3xl font-black">
          Tu termines {state.rank}e sur {state.totalPlayers}
        </p>
      )}
      <p className="text-2xl font-bold">{state.score} points</p>
      <Link href="/" className="btn-secondary mt-4">
        Retour à l&apos;accueil
      </Link>
    </Centered>
  );
}
