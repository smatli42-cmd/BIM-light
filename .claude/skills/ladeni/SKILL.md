---
name: ladeni
description: Ladicí režim BIM-light – jedna session ladí jednu věc s uživatelem v živém náhledu (dev server v panelu prohlížeče aplikace), bez commitů, testů a CI u každé úpravy; testy a jedno CI až po „funguje“. Použij, když zadání session říká „ladicí režim“ nebo uživatel ladí věc přímo se session.
---

# Ladicí režim (pokyn uživatele 2026-12-18)

Uživatel mluví přímo s touto session. Koordinátor (hlavní chat) jen připraví zadání a po „hotovo“ věc převezme.
Cíl: úprava vidět do pár minut, ne za půl hodiny.

## Začátek

1. Ve worktree `npm ci` (pokud chybí `node_modules`).
2. `preview_start {name: "web"}` → živý náhled v panelu prohlížeče; přejdi na
   `http://localhost:5173/BIM-light/?ukazka=<klíč>` (a `&flags=…`, je-li třeba). Server běží celou dobu, změny
   se ukážou samy (HMR = vite po uložení souboru stránku obnoví).
3. Uživateli jednou větou: „Náhled je v panelu prohlížeče této session, piš připomínky sem.“

## Ladění (opakuje se)

- Připomínka → oprava v kódu → **sám se podívej** (snímek / `read_page` ve 3D, půdorysu, řezu podle věci) →
  krátce uživateli, co se změnilo a kam se podívat. Víc připomínek najednou = jedna oprava.
- **Bez commitu, bez pushe, bez CI, bez nových testů** u každé úpravy. Spouštěj jen rychlé dotčené testy, když
  si nejsi jistý, že jsi nic nerozbil (`npx vitest related <soubory> --run`).
- Žádná kontrola rozdílu, nápověda ani STAV během ladění.

## Konec – až uživatel řekne „funguje“ / „hotovo“

1. Hlavní testy na celé chování (název s odkazem na zdroj), u kresby i e2e v oblasti; dotčené testy místně.
2. `npm run typecheck`, `npm run lint`, jeden commit (nebo pár po věcech), zpráva česky.
3. Rozhodl Code jen nová rozhodnutí do `docs/STAV-<oblast>.md`.
4. Push podle zadání: `nahledy/<jméno>` (řada, do main později) nebo `auto/<jméno>` (rovnou do main);
   předtím `git fetch origin && git rebase origin/main` (u náhledové řady `git merge origin/main`).
5. Počkej na zelené CI, ověř `verze.txt`, zastav dev server (`preview_stop`) a napiš jednu zprávu: commit,
   větev, co je hotové. Koordinátor pak session archivuje a spustí další věc.
