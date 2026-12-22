# Claude Code — Quizz

Ce dépôt utilise le même harnais agent que Cursor.

**Lire en priorité** : [../HARNESS.md](../HARNESS.md) puis [../AGENTS.md](../AGENTS.md).

- **Skills projet** : `.claude/skills` → `agents/skills/` (source unique, partagée avec Cursor). Commencer par
  `quizz-overview`, puis charger le skill du domaine touché (`quizz-nextjs`, `quizz-realtime`, `quizz-data`,
  `quizz-ui`, `quizz-deploy`, `quizz-testing`).
- **Hooks** (`settings.json`, scripts dans `hooks/`) :
  - `PreToolUse` Bash → `git-guard.mjs` refuse toute écriture git/gh, même dans une commande composée ;
  - `PostToolUse` Edit/Write → `post-edit.mjs` : prettier + eslint --fix sur le fichier (les erreurs ESLint
    restantes reviennent à l'agent) et rappel `harness-sync` si le fichier est structurant ;
  - `Stop` → `verify.mjs` : `pnpm verify` doit passer avant de rendre la main (sauté si rien n'a changé
    depuis le dernier passage vert).
- **Délégation** : tâches simples → modèle rapide / exploration ciblée ; architecture → modèle principal
  (skill `delegate-tasks`).
- **Git** : **jamais** de `commit`, `push`, `add` ni autre écriture git/gh — skill `no-git-writes`.
