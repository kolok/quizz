"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, register } from "@/app/actions/auth";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const [state, action, pending] = useActionState(mode === "login" ? login : register, undefined);
  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <form action={action} className="card space-y-4">
        <h1 className="text-2xl font-black">
          {mode === "login" ? "Connexion" : "Créer un compte"}
        </h1>
        <p className="text-sm text-gray-600">
          Un compte sert à créer et animer des quiz. Les joueurs n&apos;en ont pas besoin.
        </p>
        <input type="hidden" name="next" value={next ?? ""} />
        {mode === "register" && (
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Nom</span>
            <input name="name" required maxLength={50} className="input" autoComplete="name" />
          </label>
        )}
        <label className="block space-y-1">
          <span className="text-sm font-semibold">E-mail</span>
          <input name="email" type="email" required className="input" autoComplete="email" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Mot de passe</span>
          <input
            name="password"
            type="password"
            required
            minLength={mode === "register" ? 8 : undefined}
            className="input"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>
        {state?.error && (
          <p className="text-answer-red rounded bg-red-50 p-2 text-sm font-semibold">
            {state.error}
          </p>
        )}
        <button className="btn-primary w-full" disabled={pending}>
          {pending ? "…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
        </button>
        <p className="text-center text-sm text-gray-600">
          {mode === "login" ? (
            <>
              Pas encore de compte ?{" "}
              <Link className="text-brand font-semibold" href={`/register${suffix}`}>
                Inscription
              </Link>
            </>
          ) : (
            <>
              Déjà inscrit ?{" "}
              <Link className="text-brand font-semibold" href={`/login${suffix}`}>
                Connexion
              </Link>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
