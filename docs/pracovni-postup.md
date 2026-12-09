# Jak spolu pracujeme (pokyny uživatele pro Claude Code)

Přeneseno z lokální paměti Claude Code 2026-11-27 kvůli přechodu na jiný počítač. Paměť se mezi počítači
nepřenáší, tento soubor ano. Na začátku session ho přečti spolu s `CLAUDE.md` a `docs/STAV.md`.

## Web místo lokálního náhledu (2026-11-24)

- Uživatel zkouší jen webovou verzi https://smatli42-cmd.github.io/BIM-light/ (GitHub Pages z `main`).
  Lokální náhled uživateli nespouštět.
- **Balík** se zkouší na náhledu https://smatli42-cmd.github.io/BIM-light/nahled/ (větev `nahled`, 2026-12-09):
  session pushuje do `nahled` bez ptaní; do `main` slučuje až na pokyn uživatele („hotovo“, „zapracuj“) po
  celých testech. **Drobnost** jde rovnou do `main` (oddíl „Balík a drobnost“).

## Ověřit CI, než řeknu „je na webu“ (2026-11-27; doba a náhled 2026-12-09)

- Po každém pushi do `main` nebo `nahled` zkontrolovat, že prošlo CI i navazující běh **Nasazení webu**
  (samostatný, spustí se po zeleném CI). 2026-11-27 padalo CI pět pushů po sobě a web se nenasazoval.
- Nejrychleji bez API: https://smatli42-cmd.github.io/BIM-light/verze.txt (náhled
  https://smatli42-cmd.github.io/BIM-light/nahled/verze.txt) obsahuje nasazený commit a větev. Souhlasí-li
  s posledním pushem, prošlo CI i nasazení. Stránka se drží v mezipaměti do 10 min – přidat `?v=<číslo>`.
- Když nesouhlasí: stránka https://github.com/smatli42-cmd/BIM-light/actions ve vestavěném prohlížeči, nebo
  veřejné API `https://api.github.com/repos/smatli42-cmd/BIM-light/actions/runs?per_page=5` (limit 60 dotazů
  za hodinu na IP pro všechny sessions dohromady – nehlídat smyčkou). `gh` nemusí být nainstalované.
- Doba (změřeno 2026-12-09): `main` asi 5–6 minut (vše včetně testů v prohlížeči), `nahled` 4–6 minut
  (bez testů v prohlížeči; celé jdou ručně: Actions › CI › Run workflow › `nahled`).
- Testy v CI běží na Linuxu (jiné písmo než Windows) – rozvržení rozhraní musí snést širší text.

## Kontrola zadání (2026-11-24)

- Před každým krokem ověřit zadání (`docs/`, `STAV.md`) proti kódu. Chybějící věci nahlásit, drobné
  rozpory rozumně opravit a zapsat do `STAV-rozhodnuti.md` (Rozhodl Code k potvrzení). V závěru říct, co se odchýlilo.

## Nejdřív průzkum praxe, pak kód (2026-11-30, zdůrazněno 2026-12-04)

- Před každou funkcí nejdřív zjistit, jak věc vypadá a funguje **v praxi**, ne jen co říká norma: co architekt
  opravdu nastavuje a v jakém pořadí, katalogy a konfigurátory výrobců, ovládání v Revitu, Archicadu
  a oborových programech (i jejich slabiny), návody praktiků, skutečné výkresy a realizace. Norma je mez.
- Výstup průzkumu (proměnné, typické postupy, vzhled se zdrojem) dostane uživatel k odsouhlasení dřív, než se
  programuje. Když má uživatel vzor, porovnat s ním. Do zadání vedlejších sessions to psát výslovně.
- Důvod: kóty oken „podle ČSN“ (2026-11-30) a schodiště S1–S5a (2026-12-04) odpovídala normě, ale ne praxi.

## Rozhraní podle Ardit Designeru (2026-11-25)

- Ovládání vychází z principu Ardit Designeru (`docs/koncepce-rozhrani.md`), ne z kopie: vlastní ikony,
  názvy a grafika. Před novou funkcí s rozhraním požádat uživatele o screenshot z Arditu a probrat ho.

## Koordinátor a vedlejší sessions (2026-11-27)

- Hlavní chat sám neprogramuje velké kroky: předá je vedlejší session (desktop aplikace Claude, „start
  session“) s úplným zadáním a hned je volný pro uživatele. Výsledky a dotazy sessions předává uživateli,
  jeho pokyny sessions. Malé věci (pár příkazů) dělá rovnou.
- **Jedna rozpracovaná věc (WIP 1, od 2026-12-09):** s kódem pracuje vždy jen jedna session (jeden balík od
  zadání po zapracování, i opravy po zkoušce uživatele). Souběžně smí běžet jen čtení – průzkum, návrh
  dokumentu. Připomínky k jiným částem mezitím do `docs/fronta-pripominek.md`. Výjimka: naléhavá oprava
  rozbitého webu (program nejde otevřít, ztráta dat) – koordinátor ji předtím nahlásí a sladí s balíkem.
- **Nová chyba během zapracování (pokyn uživatele 2026-12-09):** najde-li uživatel chybu v balíku, který se
  právě slučuje do `main`, session sloučení přeruší (do `main` nic), opraví chybu ve své větvi, dá ji do
  náhledu a po dalším „zapracuj“ sloučí vše najednou (jeden běh celých testů, kontrola jen nad přírůstkem).
  Mezitím smí koordinátor spustit další balík z fronty, který se nedotýká stejných souborů (jiná oblast,
  vlastní worktree). Do `nahled` jde vždy jen jeden balík: druhý pushne do `nahled` až po zapracování prvního.
- Do zadání každé session: pravidla `CLAUDE.md`, režim (balík / drobnost), větev, jedna kontrola CI.
- Nové velké kroky jen se souhlasem uživatele vysloveným v chatu.
- Uživatel má tarif Max; úzkým hrdlem je jeho testování a režie kroku, ne počet sessions.

## Balík a drobnost (2026-12-09, `docs/navrh-rychlejsi-prace.md`)

| | **Balík** (funkce, etapa) | **Drobnost** (jedna čára, slovo, výchozí hodnota, malá oprava) |
|---|---|---|
| Kde | větev `nahled`, náhled `…/BIM-light/nahled/` | rovnou `main` (nebo do běžícího balíku) |
| Testy | při práci dotčené (`vitest related`, spec oblasti); celé `check` + e2e jednou před sloučením | test na opravu + dotčené; celé jen CI |
| Kontrola rozdílu | jednou před sloučením (výchozí commit = začátek balíku) | jen nad ~100 změněných řádků kódu |
| Dokumenty | jednou na konci: STAV, STAV oblasti, nápověda, scéna, chybovost (i doba balíku), Rozhodl Code | řádek do `STAV.md`; nápověda jen při změně ovládání |
| Model | podle `modely-chybovost.md` | nejlevnější (Sonnet medium) nebo koordinátor sám |

- Sloučení balíku: `git rebase main` ve větvi `nahled`, celé testy, kontrola rozdílu, push do `main`; pak
  `nahled` = `main`. Náhodně padající test se nepouští dokola – do fronty s hlídačem.

## Model a effort před každým kolem (2026-12-03)

- Před každým kolem práce (opravy podle `docs/revize/99-souhrn.md`, větší krok) napsat uživateli, jaký model
  a jaké nastavení effort (jak důkladně model přemýšlí) použít, a krátce proč. Teprve potom kolo spustit.
- Uživatel dává přednost jistotě před cenou a rychlostí: v pochybnosti silnější model.

## Úspora tokenů (2026-12-03)

- Před spuštěním každého kola uživateli připomenout `/clear` v hlavním chatu (hned vedle doporučení modelu
  a effortu). Stav je v `docs/` a ve vedlejších sessions, vyčištěním se nic neztratí.
- Po `/clear` na stejném počítači stačí pokyn „spusť kolo …“; celý postup „pokračujeme“ z `CLAUDE.md`
  (instalace, celé testy) je pro jiný počítač.
- Kola držet úzká (pár nálezů, vyjmenované soubory). Do zadání session: číst jen vyjmenované nálezy, během
  práce pouštět jen dotčené testy, celé `npm run check` a `npm run test:e2e` jednou na konci s krátkým výpisem.
- Běžící session nepřerušovat bez důvodu; přerušenou nechat pokračovat, ne zakládat novou.
- Effort high jako výchozí, vyšší jen na výslovný pokyn uživatele.

## Průběžná kontrola kódu místo velkých revizí (2026-12-04)

- Pokyn uživatele: „musí se udělat nějaký systém, který to bude dělat průběžně“ – revize 2026-12-02 a osm
  opravných kol trvaly tři dny na nejdražším modelu. Opravná kola končí kolem 9.
- **Před sloučením balíku** (u drobnosti jen nad ~100 řádků kódu) spustí session pomocníka `kontrola-rozdilu`
  (Agent, model Sonnet, effort medium) s výchozím commitem balíku. Kontrolní seznam: `docs/kontrola-kroku.md`.
- Chyby z kontroly opraví hned (nejdřív test); rizika a drobnosti zapíše do `docs/fronta-nalezu.md` (oblasti aplikace, 3D, rozhraní a testů do `fronta-nalezu-2.md`).
  Nález, který se může opakovat, dostane hlídač (test nebo pravidlo ESLint), ne jen opravu.
- **Fronta nálezů:** session si na začátku přečte otevřené nálezy své oblasti a malé vezme s sebou; hotový
  nález smaže z fronty, commit „fronta NN-N“. Do zadání session to koordinátor připomene jednou větou.
- **Pravidelná kontrola** jednou za zhruba 10 kroků nebo před novou etapou (oddíl v `docs/kontrola-kroku.md`).
- **Chybovost modelů:** session na konci balíku (drobnost jen při chybě) přidá řádek s dobou balíku do `docs/modely-chybovost.md`; koordinátor podle
  ní doporučuje model a effort dalšího kroku (nižší model, dokud nedělá zbytečné chyby).
- Kontrola kroku stojí pár minut a zlomek tokenů celé session; nespouští se opakovaně v jednom kroku.

## Vývojová fáze: bez kompatibility se staršími projekty (2026-12-09)

- Pokyn uživatele: „celý projekt je ve fázi programování a určitě nepotřebuji hlídat kompatibilitu se starými
  projekty … až začnu dělat v programu nějakou seriózní práci, tak to nahlásím.“
- Do té doby: změna formátu projektu, stylů nebo šablon **bez migrace** (jen zvýšit `SCHEMA_VERSION`, aby se
  starší soubor neotevřel potichu špatně), bez nových vzorů `persistence/vzory`. Starší migrace a vzory, které
  překážejí, se smějí smazat nebo přegenerovat. Uložené projekty a šablony uživatele se smějí rozbít.
- Platí, dokud uživatel neohlásí ostrou práci; pak se migrace vrací (základ 9) a koordinátor to připomene.

## Sessions se nesmí rušit, žádná nesystémová práce (2026-12-09)

- Pokyn uživatele: když se něco kříží nebo by jedna session přerušila práci jiné, **napsat mu to dřív**, ať se
  to navzájem neruší; „nenech projekt sklouznout opět do nějaké nesystémové práce, vždy mě upozorni a najdeme
  řešení“.
- Kříží se: stejné soubory, `SCHEMA_VERSION`, push do `main`, který zruší rozběhnutou CI jiné session
  (`cancel-in-progress`), porty mostu, zlaté snímky. Od R1 (2026-12-09) se běhy na `main` neruší (každý má
  vlastní skupinu) a `main` s `nahled` se neruší navzájem; rušit se smí jen dva pushe do `nahled` – na CI
  jiné větve se proto nečeká.
- Nesystémová práce = opakované čekání, rušené CI, kroky bez jasného konce, oprava oprav, rostoucí režie.
  Koordinátor ji hlásí uživateli s návrhem řešení (`docs/navrh-rychlejsi-prace.md`), nečeká, až si toho všimne sám.

## Připomínky přeskáčně, fronta (2026-11-29)

- Uživatel při testování píše připomínky jednu přes druhou z různých částí programu. Koordinátor je sám
  seřadí a předá session, která má kontext. Když by připomínka kolidovala s právě běžící prací (stejné
  soubory nebo jinak), jen se zapíše do plánu `docs/fronta-pripominek.md` a udělá se později.
