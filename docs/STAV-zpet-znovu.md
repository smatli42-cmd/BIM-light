# Stav – Zpět / Znovu (opravy z revize, bod 4 z TOP 5)

Zdroj: `docs/revize/99-souhrn.md` (TOP 5, bod 4 „Jedna metoda Zpět / Znovu v sezení s pravidly“). Kolo 4, hotovo
2026-12-03. Nálezy: 60-2, 04-1, 62-1, 50-2, 50-3, 60-1, 01-1, 01-2. K vyzkoušení: `?ukazka=zpet-znovu`,
nápověda Začínáme › Zpět a Znovu.

## Co bylo špatně

- Zpět a Znovu se volaly přímo na editoru ze sedmi souborů rozhraní; žádné pravidlo nešlo dát na jedno místo (60-2).
- V režimu Upravit skupinu šlo Zpět i před vstup do režimu; Zrušit pak nevrátilo stav při vstupu (04-1).
  Místo v historii byl index, který se po 200 krocích posunul (01-2); Zrušit nechávalo kroky ve Znovu (01-1).
- Ctrl+Z v Editoru okna a v okně Priority vracelo kroky výkresu pod dialogem (62-1).
- Nástroj se o Zpět nedozvěděl: řetěz stěn se napojoval na smazanou stěnu (50-2); Backspace v řetězu vracel
  „poslední krok historie“, ne stěnu řetězu (50-3).
- Tloušťka, referenční čára a poloha značky více stěn = N příkazů, N kroků Zpět, změna napůl při chybě (60-1).

## Co je teď

- **Jádro** (`commands/history.ts`, vyčleněno z `editor.ts`): každý krok má pořadové číslo; `editor.mark()`
  vrátí **značku** (číslo posledního kroku + model v té chvíli). `squash(značka)`, `rollback(značka)`,
  `undo(hranice)`, `redo(hranice)`, `canUndoFrom`, `canRedoFrom`. Značka přežije zahození nejstarších kroků.
- **Sezení** (`apps/sandbox/src/session/history.ts`): `s.undo()` / `s.redo()` je jediná cesta z rozhraní
  (lišta, klávesy výkresu, 3D okno, okno řezu, Editor okna, Priority, „Zpět změnu vrstev“). Pravidla:
  hranice (`openUndoScope`) a oznámení nástroji. Přímé `editor.undo()` / `redo()` v `apps/sandbox/src`
  zakazuje ESLint (`no-restricted-syntax` v `eslint.config.js`, test `tools/undo-rule.test.mjs`).
- **Hranice:** Upravit skupinu (`session/groups.ts`), Editor okna (`session/window-state.ts`), Priority
  spojování (`session/priorities-dialog.ts`). Další dialog = jedno volání `openUndoScope(s, klíč, jeOtevřený)`.
- **Nástroje:** `Tool.history(dir)` – nástroj krok vyřídí sám (řetěz stěn, `tools/wall-chain.ts`);
  `Tool.modelChanged()` – vlastní zrušení rozdělané operace (Spojit prvky); bez metody se nástroj vytvoří znovu.
  Okno řezu se hlásí přes `onHistoryStep`, první klik trámu ve 3D se ověřuje proti modelu.
- **Příkazy:** `wall.setThickness`, `wall.setReferenceLine` berou `wallIds`, `wallTag.move` bere `tagIds`
  (všechno, nebo nic); starší zápis s jedním `wallId` / `tagId` platí dál.

## Rozhodl Code (k potvrzení)

1. **Značka nese i model.** Zrušit vrátí přesně model při vstupu a Hotovo slučuje od něj, i když úpravy samy
   přesáhly limit 200 kroků (první kroky úprav už v historii nejsou).
2. **Hotovo i Zrušit mažou celé Znovu** – i kroky vrácené ještě před vstupem do úprav. Jednodušší a bezpečné;
   vrácené kroky úprav by po sloučení vedly do stavu mimo historii.
3. **Znovu má stejnou hranici jako Zpět:** krok vrácený před otevřením dialogu (nebo vstupem do úprav) v něm
   Ctrl+Y nevrátí. Po zavření dialogu beze změny zase jde.
4. **Hranice zaniká sama** podle stavu rozhraní (dialog zavřený, režim skončil) – nikde se „nezavírá“ ručně,
   takže nemůže zůstat viset. Při vnoření (dialog otevřený během úprav skupiny) platí naposledy otevřená.
5. **Upravit skupinu spuštěné během jiných úprav skupiny** nejdřív dokončí ty předchozí (jako Hotovo).
   Stejně **start cvičné lekce** (značka by po výměně projektu neplatila).
6. **Krok zpět v řetězu stěn – odchylka od zadání.** Zadání: vždy příkaz `wall.delete` s id stěny. Udělal
   jsem: když je nakreslení té stěny posledním krokem historie a model se od něj nezměnil, krok se z historie
   **vyjme** (`rollback` ke značce před ním); jinak (mezi kliky proběhl jiný příkaz) `wall.delete` s id.
   Proč: s `wall.delete` by po vyčerpání řetězu další Ctrl+Z „smazané“ stěny zase vracel a historie by byla
   plná kroků Stěna / Smazat. Obě cesty mažou právě stěnu řetězu a Znovu ji nevrátí (cíl nálezu 50-3).
7. **Ctrl+Z v řetězu bez stěn** (jen první bod) = obecné Zpět a řetěz skončí. **Ctrl+Y v řetězu** = obecné
   Znovu a řetěz skončí (po kroku zpět v řetězu není co zopakovat).
8. **Výchozí chování nástroje po Zpět / Znovu:** nástroj se vytvoří znovu – zůstane zvolený, rozdělaná
   operace zmizí (Revit: Ctrl+Z při rozdělaném příkazu příkaz zruší). Výběr prvků zůstává (jen bez zmizelých).
   Příkaz nad výběrem (Přesun, Kopie…), kterému krok vzal celý výběr, se vrátí na Výběr. Zavře se místní
   nabídka, paleta u uzlu a pole pro přepis kóty.
9. **Nástroj se o změně dozví jen při Zpět / Znovu a na konci úprav skupiny**, ne po každém příkazu z info
   boxu: ty prvky nemažou a rozdělanou operaci by rušily zbytečně (změna typu nové stěny uprostřed řetězu).
10. **Cvičná lekce: hranice, ne zákaz.** Lekce má vlastní historii – při startu se historie projektu odloží
    (`saveState`) a `load` začne prázdnou; po lekci se vrátí. Zpět v lekci tedy vrací jen kroky lekce. Lekce
    bez cvičného projektu běží v projektu uživatele a Zpět v ní je jeho běžné Zpět.
11. **Příkazy se seznamem:** ve schématu není povinné `wallIds` ani `wallId` (stačí jedno z nich); chybí-li
    obojí, příkaz selže s kódem `invalid`. U tloušťky více stěn různých typů dostane každá typ své skladby
    s novým jádrem; nový typ se založí jen jednou.
12. **ESLint nehlídá `rollback` a `squash`** – volá je sezení skupin a řetěz stěn; pravidlo je jen na
    `undo` / `redo` (kromě `session/history.ts` a testů, které zkoušejí editor přímo).
13. **Rozdělení souborů (základ 33):** `commands/editor.ts` → `commands/history.ts`; `session/session.ts` →
    přichycení bodu do `session/snap-cache.ts` (`snapPoint`). Čisté přesuny, samostatné commity.

## Testy

- Jádro: `commands/history.test.ts` (6; 01-1, 01-2, hranice), `commands/wall/multi.test.ts` (5; 60-1),
  `samples/zpet-znovu-sample.test.ts` (1), kroky ve scénářích `ai/scenario.test.ts` a `scenario-walls.test.ts`.
- Sezení: `session/history.test.ts` (6; 60-2, 04-1, 62-1), `session/history-tools.test.ts` (7; 50-2, 50-3).
- Hlídač: `tools/undo-rule.test.mjs` (3).
- E2E: `e2e/zpet-znovu.spec.ts` (5: řetěz stěn, Editor okna, Priority, tloušťka více stěn, úpravy skupiny),
  `e2e/lekce.spec.ts` (+1: Zpět během cvičné lekce).

## Otevřené

- **Ostatní dialogy** (Editor typů, Nastavení podlaží, Nastavení krovu…) hranici nemají – nebyly v nálezu;
  Ctrl+Z v nich jde do celé historie jako dřív. Doplnění = jedno volání `openUndoScope` při otevření.
- **Příkaz od AI během rozdělaného nástroje** nástroj neohlásí (bod 9). Řetěz stěn se brání sám; u ostatních
  nástrojů zůstává riziko odmítnutého příkazu s hláškou, když AI smaže prvek, který si nástroj drží.
- **Hláška o přenosu do instancí skupin** (`session/group-watch.ts`) pozná krok vpřed podle délky historie;
  po dosažení limitu 200 kroků se přestane ukazovat. Drobnost mimo nálezy kola.
- **`docs/STAV.md` je těsně pod limitem 40 KB** (40 785 z 40 960 bajtů). Návrh rozdělení, až uživatel řekne: podrobné Hotovo
  z 2026-12-01 a 2026-12-02 (schodiště S1–S3, zábradlí, revize 05-1 až 05-4) do `docs/STAV-archiv-4.md`.
