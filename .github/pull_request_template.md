# Brief description of the problem solved

_Describe here the subject of the Pull Request_

**Don't forget to tag**: `bug`, `enhancement`, `documentation`, `technical`, `dependencies`

**🤔 how**: <!-- Describe all tasks completed (bullet points) -->

## Example results / UI / Data

_add images or code examples here_

## Self-review

- [ ] I have thoroughly reviewed my code
- [ ] `make check` passes locally (and `make e2e` if a UI flow changed)
- [ ] CI passes
- [ ] Game rules, timers and points stay server-side (`src/server/game.ts`)
- [ ] New Server Actions check the user and filter by owner
- [ ] Schema changes come with a Drizzle migration (`make migrate-dev name=…`)
- [ ] In case of adding environment variables, I have updated `.env.example` and the Kamal config
- [ ] I have added tests that cover the new code
