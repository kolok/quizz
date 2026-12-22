import { PlayerApp } from "./PlayerApp";

export const metadata = { title: "Quizz — Jouer" };

export default async function PlayPage({ searchParams }: PageProps<"/play">) {
  const { pin } = await searchParams;
  return (
    <PlayerApp initialPin={typeof pin === "string" ? pin.replace(/\D/g, "").slice(0, 6) : ""} />
  );
}
