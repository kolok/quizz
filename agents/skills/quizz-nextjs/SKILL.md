---
name: quizz-nextjs
description: >-
  Quizz Next.js 16 conventions: App Router pages and route groups, Server Actions (auth, quizzes), session
  cookie auth shared with Socket.IO, quiz loaders and the quiz editor. Use when adding or changing a page,
  a Server Action, authentication or data loading.
---

# Quizz — Next.js

Next.js **16.5**: read `node_modules/next/dist/docs/` before using an API you are unsure of.
`cacheComponents` is **off** (fully dynamic app); pages reading cookies are dynamic automatically.

## Routes (`src/app/`)

| Path                                     | File                                     | Notes                            |
| ---------------------------------------- | ---------------------------------------- | -------------------------------- |
| `/` (PIN entry), `/login`, `/register`   | `(site)/page.tsx`, `(site)/login/…`      | `(site)` layout = header + user  |
| `/discover`, `/quizzes`, `/quizzes/[id]` | `(site)/discover`, `(site)/quizzes/…`    | public list, mine, detail        |
| `/quizzes/new`, `/quizzes/[id]/edit`     | `(site)/quizzes/QuizEditor.tsx`          | client editor → `saveQuiz`       |
| `/quizzes/[id]/host`                     | `(site)/quizzes/[id]/host/HostSetup.tsx` | mode + options → `host:create`   |
| `/live/[pin]`                            | `live/[pin]/HostScreen.tsx`              | projected host screen, no header |
| `/play?pin=`                             | `play/PlayerApp.tsx`                     | player app, no account           |
| `/reports`, `/reports/[id]`              | `(site)/reports/…`                       | host's games only                |
| `/up`                                    | `up/route.ts`                            | health check (DB ping)           |

- Typed props: `PageProps<"/quizzes/[id]">`, `LayoutProps<"/">`; `params` and `searchParams` are promises.
- Stale route types → `rm -rf .next && pnpm exec next typegen`.

## Auth

- `src/lib/auth-core.ts` (no Next import, also used by the socket server): scrypt hashes, sessions table
  storing the **sha256** of a random token, cookie `quizz_session` (httpOnly, lax, `secure` in production).
- `src/lib/auth.ts` (server-only): `getCurrentUser()`, `requireUser(from)` → redirect `/login?next=…`.
- `src/app/actions/auth.ts`: `register`, `login`, `logout` (`useActionState` forms in `login/AuthForm.tsx`);
  `next` is sanitized (`safeNext`).

## Server Actions (`src/app/actions/quizzes.ts`)

- `saveQuiz(EditableQuiz)` returns `{ id } | { error }` (French message); validates titles, 2–4 answers, at
  least one correct, `TIME_LIMITS`; rewrites the questions in a transaction; owner check on update.
- `deleteQuiz`, `duplicateQuiz` (form actions); a public quiz can be copied by anyone signed in.
- Always: `getCurrentUser()` first, then filter by `ownerId` (or `hostId` for games). Revalidate the lists.

## Loaders

`src/lib/quizzes.ts`: `getQuiz(id)` (questions + choices ordered, owner name; invalid UUID → null) and
`toEditable()`. Visibility rule: public, or owner.
