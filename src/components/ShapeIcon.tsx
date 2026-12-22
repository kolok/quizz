import type { Shape } from "@/lib/game-types";

export function ShapeIcon({ shape, className = "h-8 w-8" }: { shape: Shape; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="currentColor">
      {shape === "triangle" && <path d="M16 3 L30 28 L2 28 Z" />}
      {shape === "diamond" && <path d="M16 2 L30 16 L16 30 L2 16 Z" />}
      {shape === "circle" && <circle cx="16" cy="16" r="14" />}
      {shape === "square" && <rect x="3" y="3" width="26" height="26" rx="2" />}
    </svg>
  );
}

export const SHAPE_NAMES: Record<Shape, string> = {
  triangle: "Triangle",
  diamond: "Losange",
  circle: "Cercle",
  square: "Carré",
};
