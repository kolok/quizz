---
name: delegate-tasks
description: Routes agent work to lighter models or specialized subagents for simple, bounded tasks. Use when planning work, before large exploration, or when the user asks about model choice. Applies to Cursor and Claude Code on Quizz.
---

# Délégation des tâches (Quizz)

## Principe

Les **tâches simples** sont déléguées à des **modèles moins puissants mais suffisants**, ou à des **sous-agents spécialisés**, pour préserver le modèle principal pour l'architecture et les changements à risque.

## Décision rapide

```
La tâche est-elle mécanique et vérifiable (lint, format, un test, grep, traduction) ?
  → OUI : modèle rapide / shell direct / explore rapide
  → NON : continuer

Est-ce une exploration large sans écriture ?
  → OUI : sous-agent explore
  → NON : continuer

Touche-t-elle auth, schéma + migration, moteur de partie, déploiement, perf ou plusieurs domaines ?
  → OUI : modèle principal + AGENTS.md
```

## Cursor

| Besoin            | Action                                             |
| ----------------- | -------------------------------------------------- |
| Trouver du code   | `Task` + `explore`, rapide                         |
| Fix ciblé + tests | Shell `make check` / `pnpm exec vitest run <file>` |
| Revue sécurité    | Skill ou sous-agent dédié                          |

Choisir un modèle **fast** quand l'UI le propose pour un sous-agent.

## Claude Code

- Chercher puis lire 3 à 5 fichiers pertinents, pas tout `src/`.
- Plan court, puis edits ; `make check` à la fin.

## Exemples

**Déléguer** : « Où est défini l'évènement `player:answer` ? », `make format`, « corrige ce texte d'interface ».

**Ne pas déléguer** : nouveau mode de jeu, changement du calcul des points, changement de schéma + migration, modification de l'image Docker ou du déploiement.
