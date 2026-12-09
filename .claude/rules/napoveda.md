---
paths:
  - "docs/napoveda/**"
---

# Nápověda (`docs/napoveda/`)

- Pravidla psaní stránek: `docs/napoveda/README.md` (hlavička, osnova, odkazy); rozhodnutí `docs/navrh-napovedy.md`.
- Ke každé nové funkci odstavec: co to je, jak na to, typický postup. Česky, krátce, pojem jednou větou.
- Generované části (příkazy, klávesy, dotazy, vlastnosti) se nepíšou ručně – jen řádek `<!-- generuje: … -->`.
- Hlídá `apps/web/src/help/pages.test.ts` (hlavička, jedinečné `id`, platné odkazy).
