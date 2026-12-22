# Harnais agent Quizz (Cursor + Claude)

Ce dépôt embarque un **harnais** : règles, skills et hooks qui orientent les agents IA (Cursor Agent, Claude Code, CI) vers les mêmes conventions, sans dupliquer la documentation technique de [AGENTS.md](./AGENTS.md).

Le harnais est **autonome** : tous les chemins sont relatifs à ce dossier, qui peut être copié ailleurs tel quel.

## Objectifs

1. **Un seul référentiel** pour les workflows agent (skills, manifeste, hooks).
2. **Compatibilité Cursor et Claude** : les skills vivent sous `agents/skills/` ; Cursor les charge via `.cursor/skills` (lien symbolique).
3. **Délégation aux modèles adaptés** : les tâches simples ne consomment pas le modèle le plus capable.
4. **Maintenance automatique** : après modification d'un fichier « structurant », l'agent vérifie si le harnais doit suivre (hook + skill `harness-sync`).
5. **Git en lecture seule** : l'agent **ne lance jamais** de commande git ou `gh` qui modifie le dépôt — **pas de `commit`, pas de `push`**, pas de `add`, rebase, merge, etc.

## Git : lecture seule (obligatoire)

| Autorisé (exemples)                                                   | Interdit                                                                |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `git status`, `git diff`, `git log`, `git show`, `git branch` (liste) | `git commit`, `git push`, `git add`                                     |
| `git rev-parse`, `git merge-base`, `git blame`                        | `git reset`, `git rebase`, `git merge`, `git cherry-pick`, `git revert` |
| `gh pr view`, `gh run list`                                           | `gh pr create`, `gh repo create`, `gh release create`                   |

- **Cursor** : le hook `beforeShellExecution` (`.cursor/hooks/git-no-write.sh`) bloque ces commandes.
- **Claude Code** : `.claude/settings.json` les refuse (`permissions.deny`) et le hook `PreToolUse` `.claude/hooks/git-guard.mjs` les bloque n'importe où dans la ligne de commande — ne pas contourner.
- **Humains** : le hook git `pre-commit` (husky + lint-staged, activé par `pnpm install`) formate et lint les fichiers indexés.

Si l'utilisateur veut versionner : proposer le message de commit et les commandes à lancer **lui-même**. Voir [agents/skills/no-git-writes/SKILL.md](agents/skills/no-git-writes/SKILL.md).

## Arborescence

```
quizz/
├── HARNESS.md                    # Ce fichier — point d'entrée du harnais
├── AGENTS.md                     # Doc technique pour agents (stack, commandes, conventions)
├── CLAUDE.md                     # Point d'entrée Claude Code (importe AGENTS.md)
├── .claude/
│   ├── CLAUDE.md                 # Rappels Claude Code
│   ├── settings.json             # Permissions + hooks (git-guard, post-edit, verify)
│   ├── hooks/*.mjs               # Scripts de hook Claude Code (Node, sans dépendance)
│   └── skills → ../agents/skills # Lien symbolique
├── .husky/pre-commit             # lint-staged (humains)
├── agents/
│   ├── harness-manifest.json     # Fichiers du harnais + déclencheurs de mise à jour
│   └── skills/                   # Skills projet (source unique)
└── .cursor/
    ├── hooks.json                # Hooks Cursor (session, post-édition, sous-agents, git)
    ├── hooks/                    # Scripts de hook (bash + python3)
    ├── rules/*.mdc               # Règles Cursor persistantes
    └── skills → ../agents/skills # Lien symbolique
```

## Délégation : modèles et sous-agents

Réserver le modèle principal aux décisions d'architecture, aux changements transverses et aux bugs ambigus. Déléguer le reste à des **modèles plus légers** ou à des **sous-agents** dès que la tâche est bornée et peu risquée.

| Type de tâche                                                 | Délégation recommandée                                 |
| ------------------------------------------------------------- | ------------------------------------------------------ |
| Recherche de fichiers, « où est X ? », cartographie rapide    | Sous-agent `explore` (rapide)                          |
| Lint, format, typecheck, un fichier de test, commandes Make   | Shell direct / modèle rapide, sans refactor au passage |
| Texte d'interface, composant UI isolé                         | Modèle rapide, puis `make check`                       |
| Investigation CI                                              | Sous-agent dédié                                       |
| Schéma + migration, auth, moteur de partie, déploiement, perf | **Modèle principal** + lecture d'`AGENTS.md`           |

**Anti-patterns** : le modèle le plus puissant pour renommer une variable ou reformater ; 50 lectures de fichiers sans sous-agent d'exploration.

Voir [agents/skills/delegate-tasks/SKILL.md](agents/skills/delegate-tasks/SKILL.md).

## Skills projet

| Skill            | Quand l'utiliser                                                              |
| ---------------- | ----------------------------------------------------------------------------- |
| `quizz-overview` | Début de tâche : produit, démarrage rapide, index des skills, règles d'or     |
| `quizz-nextjs`   | Pages, Server Actions, auth par cookie de session, chargement des données     |
| `quizz-realtime` | Moteur de partie (Socket.IO), phases, chrono, points, écrans animateur/joueur |
| `quizz-data`     | Schéma Drizzle, migrations, seed, rapports                                    |
| `quizz-ui`       | Tailwind v4, formes et couleurs des réponses, thèmes, son, mobile             |
| `quizz-deploy`   | Image Docker, release GHCR, déploiement Kamal sur le serveur Kimsufi          |
| `quizz-testing`  | `pnpm verify`, Vitest, Playwright, hooks, CI                                  |
| `delegate-tasks` | Avant un gros travail — choisir modèle / sous-agent                           |
| `harness-sync`   | Après changement d'un fichier structurant (voir le manifeste)                 |
| `no-git-writes`  | Avant toute commande `git` / `gh` — lecture seule uniquement                  |

Les skills par domaine sont courts et pointent vers les fichiers réels : les tenir à jour quand le code
change (le manifeste associe chaque zone du code à son skill).

## Hooks Cursor

Configurés dans [.cursor/hooks.json](.cursor/hooks.json) :

| Événement                              | Rôle                                                            |
| -------------------------------------- | --------------------------------------------------------------- |
| `sessionStart`                         | Rappel : lire `HARNESS.md` / `AGENTS.md`, délégation, git       |
| `postToolUse` (`Write` / `StrReplace`) | Vérifie si le fichier modifié impose une mise à jour du harnais |
| `subagentStart`                        | Rappel de délégation selon le type de sous-agent                |
| `beforeShellExecution` (`git` / `gh`)  | Refuse commit, push, add et autres écritures git/gh             |

## Hooks Claude Code

Configurés dans [.claude/settings.json](.claude/settings.json) (scripts Node dans `.claude/hooks/`) :

| Événement                                | Rôle                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `PreToolUse` (`Bash`)                    | `git-guard.mjs` : refuse les écritures git/gh, même dans `cd x && git …`                               |
| `PostToolUse` (`Edit\|Write\|MultiEdit`) | `post-edit.mjs` : prettier + eslint --fix ; erreurs ESLint renvoyées ; rappel harness-sync             |
| `Stop`                                   | `verify.mjs` : `pnpm verify` doit être vert (sauté si l'arbre n'a pas changé depuis le dernier succès) |

Le rappel harness-sync lit le même manifeste que le hook Cursor `harness-sync-check.py`.

## Quand mettre à jour le harnais

Dès qu'un changement touche :

- `package.json`, `Makefile`, `docker-compose.yml`, `Dockerfile`, `.env.example`, `.github/`
- `src/db/schema.ts` ou les migrations `drizzle/`
- `src/lib/auth.ts`, `src/lib/auth-core.ts`, `src/app/actions/auth.ts`
- `server.ts`, `src/server/game.ts`, `src/lib/game-types.ts`, `src/lib/scoring.ts`
- les conventions décrites dans `AGENTS.md`

Mettre alors à jour `agents/harness-manifest.json`, le skill concerné, `.cursor/rules/*.mdc` et les sections pertinentes d'`AGENTS.md`. Le hook `harness-sync-check` renvoie un rappel ; l'agent doit **proposer** les mises à jour, pas les ignorer.

## Checklist agent (fin de tâche)

- [ ] `make check` (= `pnpm verify` : typecheck + format + lint + tests unitaires, imposé par le hook `Stop`) ; `make e2e` si un parcours UI a changé
- [ ] Nouvelle fonctionnalité visible : un scénario Playwright ; nouvelle logique pure : un test Vitest
- [ ] Toute nouvelle Server Action vérifie l'utilisateur (`getCurrentUser`) et filtre par propriétaire
- [ ] Toute règle de jeu reste calculée côté serveur (`src/server/game.ts`), jamais côté client
- [ ] Fichier structurant modifié : harnais à jour (dont le skill du domaine), ou « non nécessaire » justifié
- [ ] Diff minimal, code en anglais
- [ ] Aucune commande git/gh en écriture exécutée par l'agent

## Évolution du harnais

Nouveau skill : `agents/skills/<nom>/SKILL.md` (frontmatter `name` + `description` qui dit **quand** l'utiliser), puis l'ajouter à `quizz-overview` et au tableau ci-dessus. Nouvelle règle Cursor : `.cursor/rules/<nom>.mdc`. Enregistrer les nouveaux chemins dans `agents/harness-manifest.json`.
