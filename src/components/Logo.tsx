import Link from "next/link";

export function Logo({
  light = false,
  className = "text-2xl",
}: {
  light?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={`font-black tracking-tight ${light ? "text-white" : "text-brand"} ${className}`}
    >
      Quizz<span className="text-answer-yellow">!</span>
    </Link>
  );
}
