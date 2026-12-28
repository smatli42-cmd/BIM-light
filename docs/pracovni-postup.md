# Jak spolu pracujeme

Platí od 2026-12-09 (schválil uživatel: „spustíme úpravu pro rychlejší chod“). Zdůvodnění a zdroje:
`docs/vyzkum-postup-ai.md`. Starší znění: `git log -- docs/pracovni-postup.md`. Nová poučení se stávají testem,
pravidlem ESLint nebo hookem; do tohoto souboru jen to, co jinak nejde – a za novou větu jinou smazat.

## Role

- **Uživatel = vlastník produktu a tester.** Říká, co se má stát a jak to má vypadat (u funkce 3–8 příkladů
  v řeči architekta, ideálně se screenshotem), jednou až dvakrát denně projde dávku „ke schválení“ (odkazy
  a obrázky před / po) a hlásí chyby screenshotem. Zkouší jen web https://smatli42-cmd.github.io/BIM-light/.
  Nevolí model ani effort, nepřipomíná `/clear`, nepřenáší zprávy mezi chaty.
- **Koordinátor (hlavní chat)** drží frontu úkolů, každému určí stupeň a oblast, spouští pracovní sessions,
  řadí připomínky (kolidující do `docs/fronta-pripominek.md`), sestavuje dávku ke schválení a jednou denně
  aktualizuje `docs/STAV.md`. Sám neprogramuje; drobnost může uživatel zadat rovnou pracovní session.
- **Pracovní session** = jedna oblast, vlastní worktree a větev, jeden výsledek. Model a effort pevně:
  **Opus 5.5, effort medium**; vyšší jen pro záludnou chybu nebo změnu formátu dat – zdůvodní session sama.

## Tři stupně úkolu

| | **Drobnost** | **Funkce** | **Velká věc** |
|---|---|---|---|
| Co | jedna věc do ~100 řádků, bez změny formátu dat, chování jasné ze zadání | nová schopnost v jedné oblasti, do ~1 dne, dá se schovat za přepínač | víc oblastí, změna formátu dat, nové jádro |
| Zadání | 1–2 věty + screenshot | akceptační list: 3–8 příkladů + odkaz na rozhodnutí v `docs/` | rozhovor → specifikace → plán rozdělený na funkce |
| Lidská brána | **žádná** | 1: akceptační list (co znamená hotovo) | 1: schválení plánu, dál jako funkce |
| Práce | test, který chybu chytí (nebo snímek před / po), oprava | za přepínačem (vypnuto) + ukázková scéna + odstavec nápovědy **ve stejné změně** | série funkcí, víc sessions souběžně |
| Kontrola | dotčené testy místně, celé CI | totéž + `kontrola-rozdilu` jednou | totéž + na konci revize celé řady |
| Do `main` | push do `auto/<jméno>`, po zelené CI sama | `auto/<jméno>` s vypnutým přepínačem; **schválení = zapnutí přepínače** | po funkcích |
| Dokumenty | jen zpráva commitu | popis změny + nápověda; STAV oblasti jen při rozhodnutí | specifikace jako záznam rozhodnutí |

- Přepínač funkce (feature flag) = zapínač: kód je na webu, ale funkce se ukáže jen s `?flags=<název>`.
  Odkaz ke schválení: `…/BIM-light/?flags=<název>&ukazka=<klíč>`. Přepínače: `apps/web/src/flags.ts`.
- Cesta do `main`: `git fetch origin && git rebase origin/main`, `git push origin HEAD:auto/<jméno>`. CI na
  větvi pustí všechny kontroly včetně e2e, po zelené sama posune `main` (fast-forward), nasadí web a větev smaže.
  Přímý push do `main` funguje dál, `auto/` je přednostní cesta. Mechanika: `docs/postup-ci-prepinace.md`.
- Co nejde schovat za přepínač (formát dat, výchozí vzhled kresby, mnoho zlatých snímků najednou), jde do
  `git push origin HEAD:nahledy/<jméno>` → náhled `…/BIM-light/nahled/<jméno>/` a čeká na schválení; pak
  `git push origin nahledy/<jméno>:auto/<jméno>`. Stará stálá větev `nahled` se už nepoužívá.
- **Průzkum praxe** (jak věc vypadá a funguje v praxi, ne jen norma) a **screenshot z Arditu** jen u velké
  věci, nového prvku a nového rozvržení rozhraní – výsledek k odsouhlasení před kódem.
- Nejasné chování: standard z Revitu / Archicadu, zapsat do „Rozhodl Code“ v `docs/STAV-<oblast>.md`,
  pokračovat. Na konci nejvýš jedna rozhodující otázka.

## Souběh a limity

- **2–3 programující sessions najednou**, každá v jiné oblasti (stěny a kreslení; střechy a schodiště;
  rozhraní a most AI; výkresy a styly; …) a ve vlastní worktree. Sessions, které jen čtou, bez limitu.
- **Nejvýš 2 věci čekají na schválení uživatelem** a nejvýš 3 otevřené větve s kódem. Plná fronta ke schválení
  = nezačínat nové funkce, dělat práci bez kontroly uživatele (testy, rozdělení souborů, nálezy z fronty).
- Kolize hlásit dopředu s řešením (pokyn uživatele 2026-12-09): stejné soubory, `SCHEMA_VERSION` (najednou
  jen jedna změna formátu), porty mostu, zlaté snímky. Nesystémovou práci (opakované čekání, oprava oprav,
  kroky bez konce) koordinátor hlásí sám s návrhem řešení.
- Chyba nalezená uživatelem v práci, která se právě slučuje: sloučení přerušit, opravit ve své větvi, sloučit
  vše najednou; jiná oblast mezitím běží dál.
- Větev žije nejvýš ~2 dny. **Každý úkol i každé kolo oprav připomínek = nová krátká session** (pokyn
  uživatele 2026-12-18): stručné zadání (popis chyby, snímek, soubory, větev), effort medium, po dokončení
  archivovat. Do dlouhé session se další práce neposílá – každý krok v ní znovu čte celou historii.

## Testy

- Místně jen dotčené: `npx vitest related <změněné soubory> --run` a e2e specifikace oblasti. Celé
  `npm run check` a celé e2e **pouští CI** na každé změně – místní plný běh před sloučením se nedělá.
- Každé pravidlo z dokumentů = test (název začíná odkazem na zdroj); oprava chyby = nejdřív test, který ji chytí.
- Náhodně padající test se nepouští dokola: do karantény (`@karantena` + `tools/karantena.json`).
- Hlídač změn v CI propustí ubytý nebo přeskočený test jen s řádkem `Testy: <důvod>` ve zprávě commitu
  a změněný zlatý snímek jen se `Snímky: <důvod>`. `SCHEMA_VERSION` se mění jen o +1 a v jednom commitu.
- Závěrečná zpráva = důkaz: spuštěný příkaz s výstupem, snímek dotčené scény (`app_capture`) a odkaz
  `?ukazka=` / `?flags=`. Věta „testy prošly“ nestačí.
- „Je na webu“ až když `…/BIM-light/verze.txt?v=<číslo>` ukazuje poslední commit (CI ~5 min + nasazení).
  Jinak stránka Actions ve vestavěném prohlížeči; veřejné API má limit 60 dotazů / h pro všechny sessions –
  nehlídat smyčkou.

## Revize

- Nezávislý recenzent `kontrola-rozdilu` **jednou na změnu u funkce a velké věci** (u drobnosti ne). Dostane
  výchozí commit a akceptační list; hlásí jen chyby správnosti doložené místem. Kontrolní seznam
  `docs/kontrola-kroku.md`.
- Chyby z kontroly opravit hned (nejdřív test). Rizika a drobnosti do `docs/fronta-nalezu.md` / `-2.md`.
  Nález, který se může opakovat, dostane hlídač (test, ESLint).
- Místo pravidelné velké revize týdenní úklidová session (duplicity, mrtvý kód, dělení souborů).

## Dokumenty

- `CLAUDE.md` krátký; pravidla oblastí v `.claude/rules/` (načtou se při práci v oblasti), postupy
  v `.claude/skills/` (`/ladeni`, `/drobnost`, `/funkce`, `/ukazka-a-napoveda`, `/zapnout-flag`, `/davka-ke-schvaleni`).
- **Už se nedělá u každého kroku:** zápis do `docs/STAV.md` (jen koordinátor denně), řádek do
  `docs/modely-chybovost.md` (nahrazeno měřením), soupis 5 největších souborů (hlídá `check:size`), STAV oblasti
  bez nového rozhodnutí, čtení tří dokumentů na začátku session.
- Rozhodnutí v `docs/` se mění jen na pokyn uživatele; dokumenty Code sám nedělí (návrh do `docs/STAV.md`).

## Měření

Měří se automaticky z GitHubu, ne ručním zápisem (`npm run lead-time`, `tools/lead-time.mjs`): **lead time** (od zadání / PR po
web, medián týdně zvlášť pro drobnost a funkci), čekání na člověka (počet a stáří), CI napoprvé, chyby nalezené
uživatelem za týden. Cíl (odhad): drobnost 15–20 min na webu, funkce sloučená týž den. Když medián drobnosti
po krocích 1–2 neklesne pod ~25 min, hledat příčinu v datech, ne přidávat pravidla.

## Trvalé pokyny uživatele

- **Pracovní verze (2026-12-27):** na `…/BIM-light/prace/` běží vydaná verze pro skutečné projekty, vývoj zůstává
  v kořeni. Od vydání 1 platí základ 9 v plném znění: každá další verze otevře soubory všech vydání, změna formátu
  má převod a zahození dat souhlas uživatele. Nutná oprava bez změny formátu jde rovnou do `prace` a hned zpět do
  `main`, jinak se vydává nová verze (`docs/postup-ci-prepinace.md` 8). Formáty před vydáním 1 se nehlídají.
- **Zrychlený režim (2026-12-18, platí pro vývojovou verzi):** uživatel v programu nepracuje, jen ho
  zkouší. Proto: (1) před předáním session sama zkontroluje obraz ukázky – snímek 3D, půdorysu a řezu
  porovná se zadáním; (2) místně jen dotčené testy, celé sady jen CI; (3) opravy připomínek effort medium,
  do ~100 řádků bez `kontrola-rozdilu`, test na chybu zůstává; (4) etapy jedné řady se staví na jedné
  náhledové větvi a do `main` jdou najednou, nápověda a ukázky se doladí při sloučení; (5) když jedna věc
  čeká na uživatele, běží vedle druhá oblast.
- **Ladicí režim (2026-12-18, výchozí pro práci, kterou uživatel kontroluje):** jedna věc = jedna nová session
  (skill `/ladeni`); uživatel s ní mluví přímo a vidí živý náhled (dev server v panelu prohlížeče aplikace),
  úprava je vidět za pár sekund. Během ladění bez commitů, testů a CI; po „funguje“ hlavní testy, jeden commit
  a jedno CI. Koordinátor drží frontu: napíše zadání, spustí session, po „hotovo“ ověří, zapíše a spustí další.
- Repo je veřejné: žádná hesla, klíče ani reálná data klientů; ukázková data i v náhledech vymyšlená.
- Rozhraní podle principu Ardit Designeru (`docs/koncepce-rozhrani.md`), ne kopie: vlastní ikony a názvy.
- Testy v CI běží na Linuxu (jiné písmo): rozvržení musí snést širší text.

## Zrušeno 2026-12-09

WIP 1 (jedna session s kódem) a jedna stálá větev `nahled` s „zapracuj“; volba modelu a effortu před každým
krokem; připomínka `/clear`; čtení tří dokumentů na začátku; kontrola zadání proti kódu před každým krokem
(nahrazuje akceptační list); průzkum praxe a screenshot z Arditu u každé funkce; STAV na konci každého kroku;
ruční chybovost modelů; místní plné `check` + e2e před sloučením; povinné dokumenty u drobnosti.
Zrušený návrh: `docs/navrh-rychlejsi-prace.md`.

## Rozhodl Code (úklid pravidel, 2026-12-09)

1. Výchozí model a effort pracovní session: Opus 5.5 medium (zpráva 4.1); `kontrola-rozdilu` zůstává Sonnet medium.
2. Nálezy dál do `docs/fronta-nalezu*.md`, ne do GitHub issues (zpráva 4.7): `gh` není na počítači nainstalované.
   Přejde se, až bude `gh` přihlášené.
3. Ukázková scéna a nápověda patří k funkci ve stejné změně; u drobnosti jen když mění ovládání.
4. Soubor nad 250 řádků: jen varování (`check:size`), dělí se samostatným commitem při dalším doteku; tvrdý
   limit 400 v CI.
5. `docs/STAV.md` zkrácen; dosavadní obsah beze změny v `docs/archiv/STAV-do-2026-12-09.md`.
6. Sekce „Etapa 0 – mimo rozsah“ a popis struktury složek z `CLAUDE.md` vypuštěny (zastaralé / agent je vyčte
   z repa); pravidla jádra a webu jsou v `.claude/rules/`.
7. Opravené rozpory (zpráva 3 a 4.10): WIP 1 × „mezitím další balík“; jedna větev `nahled` × souběh; bod 15
   kontrolního seznamu a základ 9 (migrace) × vývojová fáze; recenzent „po každém kroku“ × „jednou před
   sloučením“; model „silnější v pochybnosti“ × „nejlevnější u drobnosti“; effort high × medium; průzkum
   praxe před každou funkcí × „málo otázek“; screenshot Arditu u každé funkce × „neptej se po kouskách“;
   STAV po každém kroku × souběžné sessions; plné testy místně × „celé jen CI“; povinné čtení 3 dokumentů ×
   krátký kontext; doba CI 2–3 / 20 min × změřených ~5 min.
