# Quizz

Quiz en direct : l'animateur projette la partie sur un grand écran, les joueurs répondent en même temps sur leur appareil, sans compte.

Stack : Next.js 16 (App Router) + serveur Node personnalisé avec Socket.IO pour le temps réel, PostgreSQL via Drizzle ORM, pnpm.

## Démarrage

Prérequis : Node 22 (`.nvmrc`), pnpm (ou Corepack, fourni avec Node), Docker.

```bash
make setup    # .env, pnpm install, PostgreSQL (docker compose), migrations, seed
make dev      # http://localhost:3000
```

Compte démo : `demo@quizz.local` / `quizzdemo`. `make help` liste toutes les commandes.

| Tâche                         | Commande                                               |
| ----------------------------- | ------------------------------------------------------ |
| Vérification complète         | `make check` (typecheck, format, lint, tests)          |
| Correction auto format + lint | `make fix`                                             |
| Tests e2e (Playwright)        | `make e2e-install` une fois, puis `make e2e`           |
| Nouvelle migration            | modifier `src/db/schema.ts`, `make migrate-dev name=…` |
| Image de production           | `make docker-build`                                    |
| Image + base en local         | `make docker-up` / `make docker-down`                  |

Pour tester avec des téléphones sur le même réseau, ouvrez l'écran animateur via l'IP de la machine (ex. `http://192.168.1.20:3000`) : le QR code et l'adresse affichés en dépendent.

## Fonctionnalités

- **Création de quiz** : questions à 2–4 réponses (une ou plusieurs bonnes), vrai/faux, temps de réponse (5 s à 2 min), points standard, doublés ou aucun. Quiz publics visibles dans **Découvrir**, copiables dans ses quiz.
- **Lancer en direct** : choix de l'expérience (classique, équipe, précision) et options (roue dentée) :
  - affichage des questions sur l'écran des joueurs ;
  - générateur de pseudos ;
  - connexion en deux étapes (motif de formes à reproduire, qui change à chaque erreur) ;
  - thème et musique (synthétisée, sans fichier audio).
- **Salle d'attente** : code PIN + QR code ; un clic sur un pseudo exclut le joueur (avant le départ uniquement).
- **Déroulement** : question seule, puis chrono et réponses (couleur + forme), résultat avec répartition des votes, classement entre les questions, podium des trois premiers.
- **Rapports** : chaque partie est enregistrée (classement, taux de réussite et répartition par question, temps moyen).

## Calcul des points

Bonne réponse : jusqu'à 1 000 points, en baisse linéaire avec le temps jusqu'à 500 à la fin du chrono (moins de 0,5 s → 1 000 ; 10 s sur 20 → 750 ; 20 s → 500). Mauvaise réponse : 0. Points doublés ×2, aucun point ×0. En mode précision, toute bonne réponse vaut 1 000. Voir `src/lib/scoring.ts`.

## Architecture

- `server.ts` : serveur HTTP qui sert Next.js et Socket.IO.
- `src/server/game.ts` : moteur de partie (état en mémoire, chrono, scores, persistance).
- `src/db/schema.ts` : schéma Drizzle (utilisateurs, sessions, quiz, questions, parties, joueurs, réponses).
- `src/app/live/[pin]` : écran animateur ; `src/app/play` : application joueur.

Les parties en cours vivent en mémoire d'un seul processus : pour plusieurs instances, il faudrait un adaptateur Socket.IO (Redis) et un état partagé. Un déploiement interrompt donc les parties en cours.

## Déploiement (serveur Kimsufi)

- **Image** : `Dockerfile` multi-étapes (`node:22-alpine`, utilisateur `node`). Au démarrage, le conteneur applique les migrations (`scripts/migrate.ts`) puis lance le serveur sur le port **3000**. Seule variable : `DATABASE_URL`. Santé : `GET /up`.
- **Release** : après une CI verte sur `main`, `.github/workflows/release.yml` publie `ghcr.io/<owner>/quizz:<sha>` (label `service=quizz` pour Kamal), puis demande le déploiement à `kolok/kimsufi-infra` (évènement `deploy-quizz`) si le secret `INFRA_DISPATCH_TOKEN` existe.
- **Kamal** : la configuration de déploiement vit dans `kolok/kimsufi-infra`, sur le modèle de mydoc (rôle web sur le port 3000, healthcheck `/up`, accessoire PostgreSQL).

## Harnais agent

Règles, skills et hooks pour Claude Code et Cursor : voir [HARNESS.md](HARNESS.md) et [AGENTS.md](AGENTS.md). Les skills sont dans `agents/skills/` (exposés via `.claude/skills` et `.cursor/skills`).
