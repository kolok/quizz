---
name: harness-sync
description: Determines whether Quizz agent harness files must be updated after code changes. Use when editing package.json, Makefile, docker files, the Drizzle schema, auth, the game engine, or when the harness-sync hook fires.
---

# Synchronisation du harnais

## Quand appliquer ce skill

- Le hook `harness-sync-check` (Cursor) ou `post-edit.mjs` (Claude Code) a ajouté un rappel au contexte.
- Vous venez de modifier un fichier qui correspond à un `pattern` de [agents/harness-manifest.json](../../harness-manifest.json).
- Vous ajoutez une commande Make, une variable d'environnement, une dépendance majeure ou un workflow CI.

## Procédure

1. Lire `agents/harness-manifest.json` et trouver le(s) `trigger` dont le `pattern` correspond au fichier (chemin relatif à la racine du projet).
2. Pour chaque entrée de `suggest_updates` : ouvrir le fichier, vérifier commandes, chemins, conventions ; corriger ce qui est obsolète.
3. Nouveau type de fichier structurant : ajouter un `trigger` au manifeste.
4. Nouveau workflow agent récurrent : envisager un skill `agents/skills/<nom>/`.
5. Ne pas recopier `AGENTS.md` dans `HARNESS.md` : y renvoyer.

## Fichiers du harnais

`HARNESS.md`, `AGENTS.md`, `CLAUDE.md`, `.claude/CLAUDE.md`, `.claude/settings.json`, `.claude/hooks/*.mjs`, `agents/harness-manifest.json`, `agents/skills/**/SKILL.md` (dont les skills par domaine `quizz-*`), `.cursor/hooks.json`, `.cursor/hooks/*`, `.cursor/rules/*.mdc`, `.husky/pre-commit`.

Un skill de domaine qui cite un chemin, une fonction ou une commande disparue est un bug : le corriger dans la même session.

## Sortie attendue

Mise à jour nécessaire : faire les edits dans la même session que le changement de code, ou signaler clairement ce qui reste à faire. Sinon : une phrase de justification (ex. « renommage interne, aucune commande modifiée »).
