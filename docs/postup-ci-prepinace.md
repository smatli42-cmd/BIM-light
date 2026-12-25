# Postup: CI bez lidské brány, rychlá smyčka, přepínače a náhledy

Zavedeno 2026-12-09 podle průzkumu [vyzkum-postup-ai.md](vyzkum-postup-ai.md) (části 4.4–4.6, kroky 2 a 4 v části 5).
Uživatel schválil zavedení bez dalšího potvrzování. Dokument popisuje mechaniku pro agenty. Pravidla postupu
(kdy co použít) jsou v `pracovni-postup.md`.

## 1. Tři druhy větví

| Větev | CI | Co se stane po zelené CI |
| --- | --- | --- |
| `main` | vše | nasazení na web (kořen) |
| `auto/<jméno>` | vše včetně e2e | **samo do `main`** (fast-forward), nasazení, větev se smaže |
| `nahledy/<jméno>` | vše kromě e2e (od 2026-12-18; e2e při sloučení přes `auto/`) | náhled `…/BIM-light/nahled/<jméno>/`, do `main` jen po schválení |
| `nahled` (stará) | bez e2e | náhled `…/BIM-light/nahled/` – funguje do úklidu |

Jiné větve (`claude/…` z pracovních kopií) CI nespouští.

**Drobnost nebo funkce za přepínačem** (bez lidského schválení):

```
git fetch origin && git rebase origin/main
git push origin HEAD:auto/<jméno>
```

Pak počkej na web: `…/BIM-light/verze.txt` ukáže commit (`<sha> main`). Když se `main` mezitím posune,
úloha „Sloučení do main“ větev sama přestaví nad nový `main` a CI pustí znovu. Při konfliktu skončí červeně.
Pak přestav ručně (`git pull --rebase origin main`) a pushni znovu. Přímý push do `main` funguje dál.
Je to rychlejší jen o jednu kontrolu, ale e2e pak běží až po pushi.

**Změna, kterou musí uživatel vidět** (výchozí vzhled kresby, formát dat, mnoho zlatých snímků najednou):
`git push origin HEAD:nahledy/<jméno>`, odkaz `…/BIM-light/nahled/<jméno>/?ukazka=<klíč>` do zprávy.
Po schválení: `git push origin nahledy/<jméno>:auto/<jméno>` (nebo rovnou do `main`) a smazat
`git push origin --delete nahledy/<jméno>`. Náhled smazané větve zmizí při dalším nasazení (smazání ho spustí).
Jméno náhledu: malá písmena bez diakritiky, číslice a pomlčky, nejvýš 40 znaků, ne `assets`.

## 2. Rychlá smyčka (Stop hook)

`.claude/settings.json` spustí před koncem tahu `tools/rychla-kontrola.mjs`. Hook dělá tři věci:

- typy (`tsc --incremental`) balíků se změnou; při změně jádra všech čtyř;
- `vitest related` nad změněnými soubory. Soubor jádra nahradí testy ze své složky, protože přes `index.ts`
  vede import skoro ke všem testům;
- při chybě skončí kódem 2 a agent musí pokračovat.

Změněné soubory = rozdíl proti `origin/main` včetně necommitnutých. Stejný stav, který už jednou prošel,
se znovu nekontroluje. Nejvýš třikrát po sobě zastaví, pak pustí (chybu uveď ve zprávě).

Naměřeno: změna webu 16 s, změna jádra 45 s, beze změny pod 1 s. Ručně: `node tools/rychla-kontrola.mjs`.
Vypnutí: `RYCHLA_KONTROLA=0`. Celé CI (e2e, všechny testy) zůstává bránou. `vitest related` nevidí testy,
ke kterým vede cesta jen přes registr příkazů.

## 3. Hlídač změn v CI

Úloha „Hlídač změn“ (`tools/hlidac-zmen.mjs`) prochází rozsah commitů. Na větvi je to rozsah od `main`,
na `main` rozsah pushe. Každý commit se posuzuje zvlášť: zdůvodnění platí jen pro commit, v jehož zprávě je.
Hlídač hledá tyto změny:

- **smazané testové soubory, přeskočené testy** (`.skip`, `.only`, `.fixme`, `skipIf`), **ubyté `it`/`test`**:
  projdou jen s řádkem `Testy: <důvod>` ve zprávě commitu. Stačí i věta jako „rozdělení testů…“;
- **změněné zlaté snímky** (`tools/vzory/zlate-snimky*`, `*-snapshots/`): projdou jen se `Snímky: <důvod>`.
  Stačí i zmínka o snímcích nebo otiscích;
- **příkaz ubylý z rozhraní** (řádek zmizel z `tools/ui-prikazy.json`): projde jen s řádkem
  `Rozhraní: <důvod>`. Seznam všech příkazů, které jde spustit z rozhraní, porovnává se zdrojáky test
  `tools/ui-prikazy.test.mjs`; obnoví ho `node tools/ui-prikazy.mjs --obnovit` (i po přidání nové funkce).
  Rozdíl ohlásí už rychlá kontrola na konci tahu.
  Hlídají se příkazy, ne jednotlivá pole a tlačítka;
- **`SCHEMA_VERSION`**: v rozsahu ji smí měnit nejvýš jeden commit a jen o +1. Úloha Sloučení do main
  větev nepřestaví, když verzi mezitím zvýšil i `main`. Dvě větve by jinak tiše sdílely jedno číslo pro
  dva formáty. Pak přestav ručně a zvyš verzi znovu nad hodnotu v `main`.

Na větvích je hlídač bránou: bez něj se nic nesloučí ani nenasadí. Na `main` jen upozorní (žlutá anotace),
protože commit už je venku.

## 4. Přepínače funkcí

`apps/web/src/flags.ts`: seznam `FLAGS` se záznamy `{ name, description, owner, until }`.

- Zapnutí v adrese: `…/BIM-light/?flags=nazev,dalsi&ukazka=klic`. Nahoře se ukáže hláška se zapnutými
  přepínači a s překlepy.
- V kódu webu: `flag('nazev')`. Neznámé jméno vyhodí chybu. **Jádro adresu nečte.** Hodnota přepínače
  se předá jako parametr, např. `drawPlan(model, { novaSrafa: flag('nova-srafa') })`, a test jádra
  zkouší obě hodnoty.
- Test `flags.test.ts` spadne po datu `until`. Přepínač pak zapni natrvalo (smaž větev kódu a záznam),
  nebo funkci smaž. Najednou smí být nejvýš 5 přepínačů.
- E2E testy běží ve výchozím stavu (vypnuto). Pro přepínač stačí test se zapnutým přepínačem na scéně,
  které se týká.
- Ukázkový přepínač `ukazka-prepinace` smazán 2026-12-21 (místo pro `sestava-seskupit`, limit 5). E2E test hlášky je `prepinace.spec.ts`.
  Po datu ji smaž i s testem.

## 5. Karanténa náhodně padajících testů

Test v prohlížeči, který jednou projde a jednou ne a nejde hned opravit, dostane značku `@karantena` v názvu.
Zároveň přibude záznam do `tools/karantena.json`:

```json
{ "soubor": "apps/web/e2e/x.spec.ts", "test": "název", "vlastnik": "oblast", "duvod": "CI #123", "revize": "RRRR-MM-DD" }
```

Hlavní běh e2e testy s touto značkou vynechá. Úloha „Karanténa testů v prohlížeči“ je pustí zvlášť
(`E2E_KARANTENA=1`) a výsledek nic neblokuje. Test `tools/karantena.test.mjs` hlídá tři věci:

- značky a záznamy souhlasí;
- testů v karanténě je nejvýš 5;
- po datu `revize` test spadne a vlastník musí test opravit a značku smazat.

Test, který v CI prošel až napodruhé (`retries: 1`), CI ohlásí žlutým upozorněním „Náhodně padající test“
(`tools/e2e-flaky.mjs`, fronta 70-1). To je signál pro karanténu. Místní e2e běží na portu podle worktree
(`e2e/worktree-port.ts`), takže dvě sessions netestují jedno sestavení.

## 6. Nastavení repozitáře pro uživatele (nepovinné, mechanika funguje i bez něj)

Nic z toho jsem neměnil. Zlepšilo by to jistotu:

1. **Ochrana `main` (aby do `main` nešlo nic bez zelené CI):** GitHub → repo BIM-light → Settings → Branches →
   Add branch ruleset (nebo Rules → Rulesets → New ruleset → New branch ruleset).
   - Name `main`, Enforcement Active, Target branches → Add target → Include default branch.
   - Zaškrtnout **Require status checks to pass** a přidat Statické kontroly, Hlídač změn,
     Testy jádra 1–4/4 a Testy v prohlížeči 1–4/4.
   - Do Bypass list přidat **Repository admin**, aby dál fungovaly přímé pushe (vaše i agentů s vaším
     účtem). Úloha Sloučení do main bypass nepotřebuje: posouvá `main` na commit, který kontroly už prošel.
   - Save.

   Bez bypassu by přímé pushe do `main` přestaly fungovat a všechno by muselo jít přes `auto/…`.
   To je cílový stav z průzkumu. Zapněte ho, až si postup vyzkoušíte.
2. **Automatické mazání větví po sloučení PR:** Settings → General → Pull Requests → zaškrtnout
   Automatically delete head branches. Týká se jen PR, větve `auto/…` maže CI samo.
3. **Merge queue není potřeba.** Pro osobní repo není k dispozici a fast-forward s automatickým
   přestavěním ji nahrazuje.

## 7. Rozhodl Code (2026-12-09)

- **Sloučení bez brány přes větev `auto/…` a úlohu v CI**, ne přes auto-merge PR. Auto-merge i ochrana
  větve potřebují nastavení repozitáře, které se neměnilo. Fast-forward přes `GITHUB_TOKEN` nespustí
  další CI. To je výhoda: otestovaný commit se netestuje podruhé. Web proto sestaví sama úloha sloučení
  a nasazení spustí ručně (`workflow_dispatch` jako jediná událost z `GITHUB_TOKEN` nový běh spustí).
- **Jen fast-forward, nikdy slučovací commit.** Do `main` jde přesně ten commit, který prošel CI. Když
  se `main` posune, CI větev přestaví a otestuje znovu (průzkum 4.5: „agent ji sám přestaví“).
- **Souběžná sloučení bez fronty GitHubu.** Skupina `concurrency` drží jen jeden čekající běh a ostatní by
  zrušila. Souběh proto řeší git: push, který není fast-forward, odmítne a úloha větev přestaví.
- **Push přes `GITHUB_TOKEN` posune `main` i přes commity, které mění `.github/workflows`.** Ověřeno
  2026-12-09 při zavedení (commity už byly ve větvi na GitHubu). Kdyby GitHub někdy odmítl, úloha skončí
  červeně a commit je potřeba pushnout do `main` přímo.
- **Naměřeno 2026-12-09:** drobnost přes `auto/…` od commitu po web 4 min 13 s (commit `b6d575b7`).
  Úloha sloučení trvá ~20 s, nasazení ~30 s. Předtím trval medián ~23 min (`npm run lead-time`).
- **Předpona `nahledy/`, ne `nahled/`.** Dokud existuje stará větev `nahled`, git větev `nahled/…` nepovolí
  (jméno větve nesmí být zároveň složkou). Adresa náhledu zůstává `…/BIM-light/nahled/<jméno>/`.
- **Náhledy jen pro větve s předponou `nahledy/`**, ne pro každou větev. Starých větví je 69 a každé
  nasazení stahuje všechny náhledy. Stará `nahled` zůstává v `/nahled/`, nové jsou v jejích podsložkách.
- **CI se spouští jen na `main`, `nahled`, `auto/**` a `nahledy/**`.** Větve pracovních kopií (`claude/…`)
  by jinak zahltily frontu běhů (20 souběžných úloh, jeden běh CI má až 13).
- **Hlídač změn přijímá i volnější větu** („rozdělení testů“, „otisky kresby“), aby nezastavil zavedené
  zprávy commitů. Na `main` jen upozorní.
- **Stop hook u jádra pouští testy ze složky změněného souboru**, ne `vitest related`. Plný related
  u jádra trval 2 min, testy složky 45 s. Úplnost hlídá CI.
- **Karanténa jen pro e2e** (Playwright umí značky a `grepInvert`). Náhodné pády byly dosud jen v prohlížeči.
  Termín revize a limit 5 jsou časovaná bomba jako u přepínačů.
- **Hláška přepínačů** se ukáže jen se `?flags=`. Bez parametru se rozhraní ani zlaté snímky nemění.
