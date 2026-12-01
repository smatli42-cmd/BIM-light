# BIM-light – stav: úpravy prvků (Prodloužit, Oříznout)

Vyčleněno ze `docs/STAV.md` (oblast úprav, 2026-11-29). Pravidla chování jsou v
`docs/pravidla-interakce-bim-light.md`, sekce „Prodloužit a oříznout [R, 2026-11-29]“.

## Hotovo

### Prodloužit a Oříznout (2026-11-29) – scéna `?ukazka=prodlouzit-oriznout`

- Jádro `trim/`: staničení po úsečce i oblouku (`station.ts`), hledání cíle prodloužení a plán oříznutí
  (`plan.ts`), hranice z modelu – líce stěn podlaží, osy trámů v půdorysu (`boundaries.ts`).
- Příkazy `element.extend` (elementId + end, nebo point u konce; boundaryIds = jen tyto hranice)
  a `element.trim` (elementId + point na odstraňované části). Stěna: `commands/wall/extend-trim.ts` – konec se
  posune na líc hranice a uloží se napojení T (ATSTART / ATEND → ATPATH); vyříznutí středu = `wall.split`
  a zkrácení obou částí. Trám: `commands/beam/extend.ts` – zakončení konce „k prvku“ (druhý trám).
- Dotazy `element.extendTarget` (kam a o kolik se konec prodlouží) a `element.trimTarget` (start / end /
  middle / none / inside, nové konce) – pro AI i náhled.
- Sandbox: nástroje Prodloužit (Shift+E) a Oříznout (Shift+T) v liště úprav vedle Do rohu
  (`interaction/tools/commands/extend-trim-tool.ts`), náhled výsledku při najetí (náhled modelu z jádra),
  Shift přepíná režim, klikání pokračuje, Esc končí, hláška z jádra, když není co dělat.
- Testy: `commands/wall/extend-trim.test.ts` (rovná i oblouková stěna, ořez konce, vyříznutí středu, zámek
  kóty, Undo, trám), AI `ai/scenario-extend-trim.test.ts`, e2e `prodlouzit-oriznout.spec.ts`.
- Ukázkový dům: nic nepřibylo – jde o nástroj úprav, ne o nový prvek modelu.

### Oprava: Oříznout přesah u T dá roh L (2026-11-29, hlášení uživatele) – scéna `?ukazka=oriznout-roh`

- Ořez přesahu stěny za stěnou, která na ni dochází v T, dřív stěnu zkrátil k bližšímu líci a obě stěny
  odpojil. Nově vznikne roh L jako u Do rohu (`commands/wall/trim-corner.ts`), dotaz `element.trimTarget`
  vrací u takového řezu `corner: true` a bod v rohu, náhled ukazuje skutečný výsledek.
- Hranice: líce stěny napojené v T se pro ořez protáhnou přes celou tloušťku řezané stěny
  (`trim/boundaries.ts`) – dřív končily na jejím líci a referenční čáru řezané stěny neprotínaly.
- Testy `commands/wall/trim-corner.test.ts` (přesah svislé, přesah vodorovné, ořez uprostřed = dva rohy,
  kříž X dál dává T).

## Rozhodl Code (k potvrzení)

1. **Klávesy Shift+E a Shift+T:** písmena E (Spojit prvky) a T (Do rohu) jsou obsazená příbuznými nástroji,
   Shift+písmeno je rozšiřuje (E = AutoCAD EXtend, T = Trim). Ikony jsou v liště úprav vedle Do rohu, kde jsou
   ostatní úpravy (zadání zmiňovalo levou lištu – úpravy jsou ale v liště příkazů nahoře).
2. **Stěna končí na bližším líci cílové stěny** (referenční čára prodlužované stěny), uloží se T; spoj vrstev
   dořeší napojení (priority spojování). Revit prodlužuje k líci zvolené hranice, rychlý režim AutoCADu
   k první hraně, kterou paprsek protne.
3. **Oříznutí konce:** nový konec leží na líci protínající stěny, který je blíž zbylé části (AutoCAD řeže
   na řezné hraně – u tlusté stěny je to tento líc). Kříž X s touto stěnou se nahradí T.
4. **Mezi dvěma průsečíky se střední část vyřízne** (AutoCAD) a stěna se rozdělí na dvě (jako Rozdělit X):
   první část zůstane s původním id, druhá je nová; obě napojené v T. Kříže za vyříznutým úsekem přejdou
   na druhou část.
5. **Hranice = viditelné stěny aktivního pohledu a trámy podlaží** (rychlý režim AutoCADu), bez výběru hranic.
   Průsečík do 1 mm od konce se nepočítá (konec na hranici už leží).
6. **Dosavadní napojení konce se nahradí** novým T – původní roh se rozpojí, druhá stěna stojí (základ 25).
   Vztahy, které po zkrácení ztratily smysl (T jiné stěny na odstraněné části, kříž bez průsečíku), se smažou.
7. **Nová stěna se k bourané neprodlouží do napojení** (pravidlo fází): konec dojde k líci, T se neuloží.
8. **Otvor v odstraňované části:** změna se odmítne s vysvětlením (otvor by byl mimo stěnu); otvor je třeba
   nejdřív smazat nebo posunout. Vyříznutí přes otvor odmítne Rozdělit.
9. **Trám:** Prodloužit jen k jinému trámu (zakončení k bližšímu líci, vztah trvá jako u Spojit prvky); svislý
   sloupek ne. Oříznout trám zatím ne – hláška odkáže na Spojit prvky (E), který konec zakončí k prvku.
10. **Oblouková stěna** se prodlužuje po své kružnici, nejvýš do uzavření kruhu.
11. **Ořez u T → roh L** (hlášení uživatele 2026-11-29; Revit „Oříznout/prodloužit do rohu“, AutoCAD TRIM se
    stěnami): když řezná stěna končí v T na ořezávané stěně a její konec leží u řezu (do součtu tlouštěk obou
    stěn), oba konce se posunou do průsečíku referenčních čar a uloží se roh (ATSTART / ATEND obou, ne
    ATPATH); čistý roh dořeší spoj vrstev. Platí pro ořez konce i pro oba řezy při vyříznutí středu. Kříž X
    (řezná stěna prochází) dál dává T. Konec řezné stěny se tím posune z líce na referenční čáru ořezávané –
    stejně jako u Do rohu.

## Otevřené

- **Čáry 2D kresby** (základ 22): hotovo 2026-12-01 – jsou hranicí i prvkem, který jde prodloužit a oříznout
  (`commands/draft/extend-trim.ts`, `docs/STAV-kresba-2d.md` Rozhodl Code 7); stěna se k 2D čáře neprodlužuje.
- Oříznout trám v půdorysu (řez na líci trámu na straně zbylé části – zakončení „k prvku“ dnes volí nejbližší
  líc od konce osy).
- Volitelně: výběr hranic (standardní režim AutoCADu), oříznutí tažením přes více prvků (fence), prodloužení
  k prodloužené hranici (zdánlivý průsečík), stěny k trámům a deskám.
