# 50 – Sandbox: základ interakce, plátno, klávesy, nápověda, lekce, galerie

Rozsah: `apps/sandbox/src/interaction/` (kořen, 13 souborů), `canvas/` (2), `keys/` (2), `help/` (5),
`lessons/` (3), `gallery/` (4) – 29 souborů. Cesty jsou od `apps/sandbox/src/`.

Jak jsem část četl: řadič myši a kláves, schránku, pole pro číslo kóty, plátno, výřez, převod nápovědy
z Markdownu a tabulku kláves řádek po řádku; rozložení dočasných kót, úchopy, lekce a galerii na stavbu.

Obecně: plátno překresluje nejvýš jednou za snímek obrazovky, i když změn přijde víc. Klávesy jsou v jedné
tabulce s testem kolizí a shody se zkratkami v registru příkazů. Nápověda se z Markdownu převádí na datovou
strukturu a kreslí se běžnými prvky – nikde se do stránky nevkládá hotové HTML (v celém sandboxu není jediné
`innerHTML`), takže text nápovědy ani názvy z projektu nemohou spustit kód.

Známé a zapsané ve STAV-skupiny (nehlásím): schránka u výběru s jinými prvky než stěnami drží jen id
originálů, po smazání originálu vložit nejde.

## Nálezy

**50-1 | interaction/tools/commands/paste-tool.ts:11–27, interaction/clipboard.ts:26–39 | A | střední | jisté**
Vložení ze schránky na jiném podlaží se chová dvojím způsobem. Samotné stěny se vloží do podlaží aktivního
pohledu (`wall.paste` dostane `storeyId`). Jakýkoli jiný výběr (deska, střecha, trám, stěny s místností…) se
vloží příkazem `selection.copy`, který podlaží nemění – kopie vznikne v původním podlaží, v aktivním pohledu
není vidět a uživatel si jí nevšimne; v původním podlaží pak leží zdvojené prvky na sobě nebo vedle sebe.
Návrh: `selection.copy` rozšířit o cílové podlaží (kopie mezi podlažími už jádro umí u skupin), nebo
vložení na jiném podlaží odmítnout s hláškou.

**50-2 | interaction/keyboard.ts:42–49 a 140–142, session/session.ts:120–127, interaction/tools/wall-tool.ts | A | střední | jisté**
Ctrl+Z a Ctrl+Y se provedou dřív, než se klávesa dostane k běžícímu nástroji, a nástroj se o změně modelu
nedozví (po změně se pročistí jen výběr). Příklad ověřený v kódu: při kreslení řetězu stěn Ctrl+Z smaže
poslední stěnu, ale nástroj si dál pamatuje její id a konec; další klik pošle `wall.create` s napojením na
neexistující stěnu, příkaz se odmítne a řetěz zůstane viset, dokud ho uživatel nezruší Esc. Totéž hrozí
u každého nástroje a režimu, který si mezi kliky drží id prvku.
Návrh: nástroj dostane zprávu „model se změnil mimo mě“ (výchozí chování: ukončit rozdělanou operaci);
u řetězu stěn Ctrl+Z udělat totéž co Backspace (krok zpět v řetězu).

**50-3 | interaction/tools/wall-tool.ts (`back`) | A | nízký | jisté**
Backspace v řetězu stěn volá obecné `editor.undo()` a spoléhá, že poslední krok historie je stěna tohoto
řetězu. Když mezi dvěma kliky proběhl jiný příkaz (změna typu nebo výšky v info boxu, příkaz od AI), vrátí se
ten a stav řetězu se přitom posune o stěnu zpět – řetěz a model se rozejdou. Po kroku zpět navíc zůstává
možnost Ctrl+Y, která stěnu vrátí bez vědomí nástroje.
Návrh: smazat konkrétní stěnu příkazem (`wall.delete` s id z řetězu) místo obecného Undo.

**50-4 | interaction/keyboard.ts:29–38 (`zoomTo`) | A | nízký | jisté**
Home (zobrazit vše) a Z (přiblížit na výběr) počítají jen se stěnami. V podlaží bez stěn (ukázka
„vikyr-strecha“, podkroví jen se střechou, výkres z 2D kresby) Home neudělá nic; střecha nebo deska
přesahující stěny se do „všeho“ nevejde; Z s vybranou deskou nebo trámem neudělá nic.
Návrh: rozsah brát z kresby pohledu (obálka všech primitiv), u výběru z úchopů výběru (`selectionGrips`).

**50-5 | interaction/keyboard.ts:50–66 | B | nízký | jisté**
Ctrl+A vybírá jen sedm druhů prvků (stejné omezení jako výběr oknem, 07-4) a výběr předává deseti poziční
parametry včetně tří prázdných polí – přidání druhu znamená hlídat pořadí parametrů na všech místech (04-3).
Návrh: výběr nastavovat objektem `{ wallIds, slabIds, … }`, který už jádro pro příkazy používá.

## Bez nálezů

`interaction/controller.ts`, `clipboard.ts` (kromě 50-1), `hits.ts`, `join.ts`, `join-markers.ts`, `mode.ts`,
`placing.ts`, `screen.ts`, `temp-layout.ts`, `tracker-fields.ts`, `types.ts`, `value-edit.ts`;
`canvas/DrawingCanvas.tsx`, `canvas/viewport.ts`; `keys/key-table.ts` a test; `help/*`; `lessons/catalog.ts`,
`lessons/types.ts` (běh lekce je nález 05-1); `gallery/*`.
