---
name: quizz-ui
description: >-
  Quizz UI conventions: Tailwind CSS v4 with custom utilities (btn, card, input) and brand/answer colors,
  answer shapes, themes, WebAudio sound, animations, mobile-first player screens, French text. Use when
  building or restyling a page or component.
---

# Quizz — UI

- Tailwind **v4**, configured in `src/app/globals.css`: theme colors `brand`, `brand-light`,
  `answer-red|blue|yellow|green`; component classes are declared with **`@utility`** (`btn`, `btn-primary`,
  `btn-secondary`, `btn-danger`, `btn-success`, `input`, `card`) — `@apply` of a plain class fails in v4.
  Animations: `animate-pop-in`, `animate-rise`, `animate-fade-up`, keyframes `shrink` (time bars).
- Answers: `SHAPES` (triangle, diamond, circle, square) and `SHAPE_COLORS` in `src/lib/game-types.ts`,
  drawn by `ShapeIcon` (`src/components/ShapeIcon.tsx`, `SHAPE_NAMES` for accessible names). The order is
  the answer index everywhere (editor, host, player, reports).
- Themes: `src/lib/themes.ts` (`THEMES`, `getTheme()`): gradient backgrounds for setup, host and player.
- Sound: `src/lib/sound.ts`, synthesized with WebAudio (no files): loops `lobby` / `question`, effects
  `join`, `gong`, `reveal`, `podium`. Needs a user gesture first (`unlock()` on "Lancer la partie").
- Text: French, hard-coded; accessible names in French (e2e selects by role + label).
- `/play` is mobile first (check 390px); `/live/[pin]` targets a projector (large type, full screen button).
- No images from other products, no brand names.
