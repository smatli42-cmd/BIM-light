# Postup: CI bez lidské brány, rychlá smyčka, přepínače a náhledy

Zavedeno 2026-12-09 podle průzkumu [vyzkum-postup-ai.md](vyzkum-postup-ai.md) (části 4.4–4.6, kroky 2 a 4 v části 5).
Uživatel schválil zavedení bez dalšího potvrzování. Dokument popisuje mechaniku pro agenty. Pravidla postupu
(kdy co použít) jsou v `pracovni-postup.md`.

## 1. Tři druhy větví

| Větev | CI | Co se stane po zelené CI |
| --- | --- | --- |
| `main` | vše | nasazení na web (kořen) |
| `auto/<jméno>` | vše včetně e2e, spolu s dalšími čekajícími (vlak, část 9) | **samo do `main`** (fast-forward), nasazení, větev se smaže |
| `nahledy/<jméno>` | typy, lint, velikost, hlídač změn a jen dotčené testy jádra (část 10); celé při sloučení přes `auto/` | náhled `…/BIM-light/nahled/<jméno>/`, do `main` jen po schválení |
| `prace` | vše včetně e2e a formátu vydání | pracovní verze `…/BIM-light/prace/` (část 8); do `main` nejde |
| `nahled` (stará) | bez e2e | náhled `…/BIM-light/nahled/` – funguje do úklidu |

Jiné větve (`claude/…` z pracovních kopií) CI nespouští.

**Drobnost nebo funkce za přepínačem** (bez lidského schválení):

```
git fetch origin && git rebase origin/main
git push origin HEAD:auto/<jméno>
```

Pak počkej na web: `…/BIM-light/verze.txt` ukáže commit (`<sha> main`). Po vlaku má commit jiné číslo než tvůj;
najdeš ho v `git log origin/main` podle zprávy. Když se `main` mezitím posune, úloha „Sloučení do main“ větev
sama přestaví nad nový `main` a CI pustí znovu. Při konfliktu skončí červeně.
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

Testy ve Vitestu běží v jednom procesu po souborech, ať se kód nepřekládá stokrát. Moduly programu se pro každý soubor
spustí znovu (`packages/core/src/testing/fresh-modules-setup.ts`), mezipaměť ani počítadlo z jiného souboru nezůstane.
Soubor s podvrženým modulem, časem nebo oknem prohlížeče dostane vlastní načtení sám (`tools/testy-izolovane.mjs`).
Padá-li test jen s ostatními, mění něco mimo moduly programu (globální proměnnou, knihovnu): patří do `DUVODY` s důvodem.
Do částí CI se soubory dělí podle délky (`tools/rozdeleni-testu.mjs`, délky od 5 s v `tools/delky-testu.json`), dlouhé
jdou první. Skutečné délky vypíše každá část jako poznámku „Délky testů“; když se části rozejdou, čísla podle ní oprav.
Vypnutí: `RYCHLA_KONTROLA=0`. Celé CI (e2e, všechny testy) zůstává bránou. `vitest related` nevidí testy,
ke kterým vede cesta jen přes registr příkazů.

**Před odesláním** (`.husky/pre-push`, `tools/pred-odeslanim.mjs`): push do `auto/`, `nahledy/`, `main` a `prace` nejdřív místně
ověří konflikt s `main`, hlídač změn a u změněných souborů formátování, lint a typy; k tomu otisky ukázek, které větev mění,
a tvar formátu dat proti vydáním. Při chybě se neodešle nic; oprav a pošli znovu. Všechny testy pouští dál CI.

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
     Testy jádra 1–4/4 a Testy v prohlížeči 1–8/8.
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
  by jinak zahltily frontu běhů (20 souběžných úloh, jeden běh CI má až 20).
- **Hlídač změn přijímá i volnější větu** („rozdělení testů“, „otisky kresby“), aby nezastavil zavedené
  zprávy commitů. Na `main` jen upozorní.
- **Stop hook u jádra pouští testy ze složky změněného souboru**, ne `vitest related`. Plný related
  u jádra trval 2 min, testy složky 45 s. Úplnost hlídá CI.
- **Karanténa jen pro e2e** (Playwright umí značky a `grepInvert`). Náhodné pády byly dosud jen v prohlížeči.
  Termín revize a limit 5 jsou časovaná bomba jako u přepínačů.
- **Hláška přepínačů** se ukáže jen se `?flags=`. Bez parametru se rozhraní ani zlaté snímky nemění.

## 8. Pracovní verze (vydání)

Schválil uživatel 2026-12-27. Vývoj je jeden (`main`), pracovní verze je jeho vydaný stav na `…/BIM-light/prace/`
pro skutečné projekty. O vydání rozhoduje uživatel přes koordinátora. Dokud větev `prace` neexistuje, web se nasazuje
jako dřív.

- **Úložiště prohlížeče** (projekty, verze, šablony, Moje atypy, nastavení, zámky) má pracovní verze vlastní, i když je
  na stejné doméně. Nové úložiště jen přes `storageName` (`apps/web/src/platform/channel.ts`), hlídá test.
- **Vydání** jsou v `packages/core/src/persistence/releases.ts`. Prázdný seznam = vývojová fáze. V liště pracovní
  verze je vidět číslo a datum vydání, v propisce commit sestavení.
- **Sestavení** leží natrvalo u vydání `pracovni-verze` na GitHubu (Releases), nemazat. Artefakty CI po 90 dnech vyprší.

### 8.1 Vydat verzi

1. Na čistém čerstvém `main`: `npm run vydani -- <číslo> [RRRR-MM-DD]` (asi půl minuty). Uloží tvar formátu a vzorové
   soubory do `tools/vzory/vydani-<číslo>/` a zapíše vydání. U vydání 1 ve stejném commitu změnit pravidla podle 8.5.
2. Commit „Vydání <číslo> pracovní verze“, push do `auto/vydani-<číslo>`, počkat na `main`.
3. Vydat přesně ten commit z `main`:

```
git fetch origin
sha=$(git log origin/main -1 --format=%H --grep='^Vydání <číslo> pracovní verze')
git push origin "$sha:refs/heads/prace"
```

4. Až `…/BIM-light/prace/verze.txt` ukáže `<sha> prace`, označit commit pro návrat (dřív ne, odmítnuté vydání by
   značku drželo): `git tag "vydani-<číslo>" "$sha"; git push origin "vydani-<číslo>"`. Změnil-li mezitím `main` formát dat, CI větev `prace`
   odmítne („Formát dat není formát posledního vydání“): vzorovou složku a řádek vydání smazat a začít znovu.

Další vydání jde stejně; `git push` do `prace` potřebuje `--force-with-lease`, když v ní byly opravy.

### 8.2 Změna formátu po vydání

Každá změna formátu zvýší `SCHEMA_VERSION` (i nové nepovinné pole) a má krok, který data převede. Test
`tools/vydani-prevody*.test.mjs` otevře soubory všech vydání a spadne, když se data ztratí, pole zmizí nebo se
přejmenuje bez převodu. Vypsané změny patří do `tools/prevody-formatu.json` s verzí, cestou a důvodem
(„převedeno: …“, „doplněno: …“, „zahozeno: …“). Zahodit data jde jen s vědomím uživatele. Totéž platí pro šablony,
Moje atypy, schránku, šablony předmětů a balíček zobrazení (ten má vlastní `DISPLAY_SCHEMA_VERSION`).

Test nepozná změnu významu při stejném tvaru (stejné pole v jiných jednotkách) ani pole, které v typu zůstalo a
program ho přestal číst. To hlídá autor změny. Nastavení rozhraní (`StoredSpec`) test nekryje: zvýšení jeho verze
bez `migrate` ho vrátí na výchozí.

### 8.3 Nutná oprava v pracovní verzi

Oprava **nesmí měnit formát dat** (CI ji jinak odmítne). Musí-li, vydává se nová verze.

```
git switch -c oprava origin/prace      # oprava + test, commit
git push origin HEAD:prace             # CI ji zkontroluje a nasadí; červená = na webu zůstává předchozí sestavení
git switch -c oprava-main origin/main
git cherry-pick <sha opravy>           # tatáž oprava zpět do vývoje, hned
git push origin HEAD:auto/<jméno>
```

### 8.4 Návrat k předchozímu vydání

`git push --force-with-lease origin "vydani-<číslo>^{commit}:refs/heads/prace"`; CI ji znovu zkontroluje a nasadí.

- Soubory uložené novějším vydáním (s vyšším formátem) starší verze **neotevře**. Řekne to a nic v nich nezmění.
- Kde je původní podoba: u prvního uložení převedeného souboru se stáhne `<název> – před převodem (formát N).bim`
  a leží i v Soubor › Verze v prohlížeči. Práce po převodu v ní není.
- V prohlížeči se otevře poslední verze, kterou starší program umí, s upozorněním; novější zůstane uložená.
- Proto se vracet jen krátce po vydání. Později raději oprava podle 8.3.

### 8.5 Znění pravidel od vydání 1 (zapsat až s vydáním 1)

`CLAUDE.md`, místo odrážky „Vývojová fáze“:

> - **Formát dat od vydání 1 (pokyn uživatele 2026-12-27):** soubory z každého vydání pracovní verze musí otevřít každá
>   další verze beze ztráty. Změna formátu = `SCHEMA_VERSION` +1 (i nové nepovinné pole) a krok převodu v jednom
>   commitu; co test vypíše, zapiš do `tools/prevody-formatu.json` s důvodem. Zahodit data jen se souhlasem uživatele.
>   Formáty starší než vydání 1 se nehlídají. Postup `docs/postup-ci-prepinace.md` 8.

`CLAUDE.md`, základ 9: „(migrace až po vývojové fázi)“ → „(převody povinné od vydání 1)“.

`docs/pracovni-postup.md`, místo odrážky „Vývojová fáze (2026-12-09)“:

> - **Pracovní verze (2026-12-27):** na `…/BIM-light/prace/` běží vydaná verze pro skutečné projekty, vývoj zůstává
>   v kořeni. Od vydání 1 platí základ 9 v plném znění: každá další verze otevře soubory všech vydání, změna formátu
>   má převod a zahození dat souhlas uživatele. Nutná oprava bez změny formátu jde rovnou do `prace` a hned zpět do
>   `main`, jinak se vydává nová verze (`docs/postup-ci-prepinace.md` 8). Formáty před vydáním 1 se nehlídají.

Tamtéž u „Zrychlený režim“: „platí po celou vývojovou fázi“ → „platí pro vývojovou verzi“.

### 8.6 Most k AI a pracovní verze

Most běží z `main`, takže může mít novější formát než stránka z `prace` (prověřeno 2026-12-27).

- **Práce v připojeném programu projekt nepoškodí.** Příkazy provádí stránka svým jádrem a ukládá uživatel. Příkaz,
  který starší stránka nezná nebo má jinak, skončí chybou. AI dostane zprávu „Program je starší … obnov stránku“;
  obnovení tu nepomůže, je to jen rada navíc.
- **Práce v souboru ho poškodit mohla:** `project_save` by soubor pracovní verze převedl na novější formát a ona by ho
  už neotevřela. Opraveno: most takový soubor bez `overwrite: true` nepřepíše a řekne proč; s ním nechá původní vedle.
- Pro častou práci AI v pracovní verzi je nejčistší most ze složky s větví `prace` (`git worktree add`).

## 9. Společný vlak (zavedeno 2026-12-28)

Dřív se skoro každá větev testovala dvakrát až čtyřikrát, protože se `main` mezitím posunul. Teď jede CI větví
`auto/…` po jednom a co se mezitím sešlo, otestuje se najednou.

- Push větve spustí jen „Společný vlak“ (`.github/workflows/vlak.yml`, logika `tools/vlak.mjs`). Ten CI pustí.
- Když žádný běh `auto/` neběží, poskládá čekající větve za sebe na `main` (od nejstarší) do větve
  `auto/vlak-<číslo>`. Poslední, prázdný commit „Vlak: N větví“ vyjmenuje, kdo jede. Jediná větev přímo nad `main`
  jede rovnou, bez vlaku.
- Zelený vlak sloučí stejná úloha a stejné kontroly jako jednotlivou větev: `main` se posune jen dopředu a jen na
  otestovaný commit. Větve cestujících se pak smažou.
- Červený vlak (spadlý test, hlídač, sloučení) se rozpojí a každá větev jede sama jako dřív.
- Konflikt: větev se z vlaku vynechá, běh to nahlásí žlutou anotací. Konflikt s jinou větví = pojede příště;
  konflikt s `main` = pustí se sama, skončí červeně a je potřeba ji přestavět ručně.
- Sama jede větev, která neprošla hlídačem změn (posuzuje před nástupem každou zvlášť). Formát dat smí ve vlaku
  měnit jen jedna.
- Větev, která mění `.github/workflows`, nečeká a jede hned: GitHub by ji po posunu `main` nedovolil přeskládat.
- Přepíšeš-li (force push) nebo smažeš větev, která právě jede ve vlaku, vlak se do `main` nedostane a ostatní
  pojedou novým. Commit navíc nevadí – pojede příště.
- Běžící běh se neruší. Nový commit do větve, která právě jede, pojede dalším vlakem.
- Když se něco zasekne, rozvrh spustí vlak každých 30 minut. Ručně: Actions → Společný vlak → Run workflow.
- `main`, `prace` a `nahledy/` beze změny.
- Strom souborů, který už celou kontrolou prošel, vlak podruhé nekontroluje (část 10).

- Spadne-li sám skript vlaku, pushnutá větev dostane CI rovnou a běh vlaku je červený.

**Návrat k dřívějšímu chování:** v `tools/vlak.json` nastav `"zapnuto": false` – každá větev dostane hned vlastní
běh. Úplné odstranění: revert commitu, který vlak zavedl.

## 10. Co smí kontrola vynechat (pokyn uživatele 2027-01-02)

Rozhoduje úloha „Rozsah kontroly“. Ve shrnutí běhu na GitHubu je česky, co se vynechalo a proč. Když neodpoví,
běží všechno. `auto/…`, `main`, `prace` a vydání mají celou kontrolu dál.

**Náhled `nahledy/…`** pouští statické kontroly, hlídač změn a z testů jádra jen dotčené (`tools/dotcene-testy.mjs`):

- vždy všechny testy v `tools/` (zlaté snímky, převody vydání, hlídače), most k AI a testy, které čtou soubory z disku;
- změna jádra: testy, které změněný soubor používají přímo nebo přes jeden další soubor, a testy z jeho složky, které
  ho používají. Přes více souborů vede cesta skoro ke všem testům, protože každá ukázka staví model všemi příkazy;
- změna webu a převodů: všechny testy, které soubor používají jakkoli daleko;
- typy, poznámky, číslo formátu a jméno přidané do rozcestníku se za změnu nepočítají, běh programu nemění;
- **celá sada** při změně nastavení testů, balíčků nebo workflow, sdíleného základu (soubor přímo používá 20 a více
  složek), modulu, který něco provede při načtení, a všude, kde nejde poznat, koho se soubor týká.

Zelený náhled proto neznamená, že projdou všechny testy. Zbytek najde `auto/…` před sloučením. Celou kontrolu náhledu
pustí Actions → CI → Run workflow nad jeho větví.

**Shodný strom ve vlaku** (`tools/rozsah-kontroly.mjs`): `auto/…` se znovu nekontroluje, jen když přesně tentýž strom
souborů (git tree) už celou kontrolou `auto/…` prošel. Typicky po opravě zprávy commitu nebo po vlaku, který se do
`main` nedostal. Musí platit všechno:

- poslední běh nad tímtéž stromem skončil zeleně, nejvýš před 24 hodinami, na větvi `auto/…` a ne z pull requestu;
- proběhly v něm všechny úlohy a v každé části jádra krok s celou sadou. Náhled ani vynechaný běh tedy neplatí;
- hlídač změn běží vždycky, čte zprávy commitů, ne soubory.

Větev přeskládaná nad posunutý `main` má jiný strom a kontroluje se celá.
