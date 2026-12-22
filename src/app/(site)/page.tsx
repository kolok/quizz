import Link from "next/link";
import { ShapeIcon } from "@/components/ShapeIcon";
import { SHAPES, SHAPE_COLORS } from "@/lib/game-types";

export default function HomePage() {
  return (
    <div className="bg-brand bg-[linear-gradient(135deg,#46178f,#6b2fd6)]">
      <section className="mx-auto flex min-h-[calc(100vh-64px)] max-w-6xl flex-col items-center justify-center gap-10 px-4 py-16 text-center text-white">
        <div className="flex gap-3">
          {SHAPES.map((s) => (
            <span key={s} style={{ color: SHAPE_COLORS[s] }} className="rounded-md bg-white/90 p-2">
              <ShapeIcon shape={s} className="h-7 w-7" />
            </span>
          ))}
        </div>
        <h1 className="text-5xl font-black sm:text-6xl">Quizz</h1>
        <form
          action="/play"
          className="w-full max-w-sm space-y-3 rounded-lg bg-white p-5 shadow-xl"
        >
          <input
            name="pin"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            placeholder="Code PIN"
            aria-label="Code PIN de la partie"
            className="input text-center text-2xl font-bold tracking-widest text-gray-900"
          />
          <button className="btn w-full bg-gray-900 py-3 text-lg text-white hover:bg-black">
            Entrer
          </button>
        </form>
        <p className="max-w-xl text-white/80">
          Pas besoin de compte pour jouer : saisissez le code PIN affiché sur l&apos;écran de
          l&apos;animateur.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/quizzes/new" className="btn-secondary">
            Créer un quiz
          </Link>
          <Link
            href="/discover"
            className="btn border-2 border-white/70 text-white hover:bg-white/10"
          >
            Découvrir des quiz
          </Link>
        </div>
      </section>
    </div>
  );
}
