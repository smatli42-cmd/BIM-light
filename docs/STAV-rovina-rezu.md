# Rovina řezu v místě otvoru – průzkum, řešení, Rozhodl Code (pokyn uživatele 2026-12-01)

Pokyn: „zobrazování řezu nad rovinou řezu, to znamená, když je třeba u okna parapet výše než řez, tak se výše
řezu musí posunout. Průzkum a řešení.“ Scéna `?ukazka=rovina-rezu`, nápověda
`docs/napoveda/anotace/rovina-rezu.md`, okno koupelny s parapetem 1 500 v `dum`.

## Průzkum

**Revit** (help.autodesk.com, *View Range*, *Plan Region*; chování rodin oken a dveří): půdorys má View Range
= Top, Cut Plane, Bottom, View Depth. Okna a dveře jsou hostované v stěně a v půdorysu se kreslí **řezem
vždy, když je řezaná jejich hostitelská stěna**, i když parapet leží nad Cut Plane (rodina okna má vlastní
půdorysnou reprezentaci, stěna se v místě okna přeruší). Kdo chce okno nad rovinou čárkovaně, mění rodinu
nebo použije **Plan Region** = obrys v půdorysu s vlastním View Range (místně jiná výška řezu).

**Archicad** (help.graphisoft.com, *Floor Plan Cut Plane*, *Door/Window Settings › Floor Plan Display*):
rovina řezu půdorysu je jedna pro projekt (*Floor Plan Cut Plane Settings*, výška nad podlažím). Okno
a dveře mají v nastavení **Zobrazení v půdorysu** (Floor Plan Display: *Projected*, *Projected with
Overhead*, *Symbolic*, *Overhead All*…): výchozí symbolické okno se kreslí řezem bez ohledu na výšku
roviny řezu. Volba *Show on Stories* určuje, na kterých podlažích je prvek vidět.

**ČSN 01 3420** (Výkresy pozemních staveb; učebnice stavebního kreslení – text normy není volně dostupný,
čerpáno ze zvyklostí uvedených v učebnicích): vodorovný řez se vede tak, aby **protínal okenní a dveřní
otvory** (obvykle 1 000–1 500 nad podlahou, lze ho lomit). Okna **nad rovinou řezu** (nadsvětlíky,
vysoko položená pásová okna) se kreslí **čárkovaně**; prvky pod rovinou plnou tenkou čarou.

**BIM-light do této změny** (kód 2026-12-01):

- rovina řezu = `view.cutPlane` (mm nad podlažím, výchozí 1 000, *Zobrazení ⋯ › Rovina řezu*, příkaz
  `view.setCutPlane`, Z4 rozhodnutí 2);
- `opening/geometry.ts` `cutRelation`: otvor protínající rovinu = *cut* (stěnu přeruší
  `junction/wall.ts` → `opening/jamb.ts`), celý nad nebo pod ní = čárkovaný obrys v tloušťce stěny
  (`opening/draw.ts`), **okno se pak nekreslilo vůbec** (`window/plan-draw.ts` `drawFillInView`) a stěna
  zůstala celistvá – okno s parapetem 1 500 v koupelně v půdorysu zmizelo;
- vícepásová stěna (Z6) bere pás pro půdorys pevně z výšky 1 000 mm (`wall/queries.ts`), ne z roviny řezu;
- výšková kóta parapetu v půdorysu není (je v pohledu a řezu, `levelDim.openings`).

## Řešení (2026-12-01)

- Jádro `opening/plan-cut.ts`: `openingPlanCut(model, otvor, rovina řezu)` vrátí vztah (cut / above /
  below), zda je rovina zvednutá a **výšku řezu otvoru nad podlažím**. `cutRelation` a `cuttingOpenings`
  přešly sem, takže stěna, okno, rekonstrukce i dotaz používají jedno pravidlo.
- Okno ve zvednuté rovině kreslí `drawFillPlan` s výškou řezu otvoru (pole, sloupky, parapety v ní);
  tvarované okno (oblouk, kruh) se ve stěně vyřízne ve středu své výšky (`openingGaps`).
- Data: `Opening.planDisplay` (*auto* bez hodnoty / *cut* / *overhead*), příkaz `opening.setPlanDisplay`,
  info box otvoru › *Zobrazení v půdorysu*; bez migrace (volitelné pole, chybí = auto).
- Dotaz: `opening.list` vrací `planCutHeight`, `planLifted`, `planDisplay`.
- Testy `opening/plan-cut.test.ts`, AI scénář `ai/scenario-plan-cut.test.ts`, e2e `rovina-rezu.spec.ts`;
  starší testy Z4 („otvor nad rovinou nepřeruší“) upraveny na nadsvětlík s parapetem od 2 000.

## Rozhodl Code (k potvrzení)

1. **Okno, dveře, nika i prázdný otvor v řezané stěně, celý nad rovinou řezu, s parapetem pod 2 000 mm nad
   podlažím se kreslí řezem**: rovina řezu se v místě otvoru zvedne **do středu výšky otvoru** (parapet +
   výška / 2). Střed zaručí, že řez projde polem okna i u oblouku a kruhu. Vzor Revit (okno v řezané stěně
   je řezané) a ČSN (řez se vede okny).
2. **Parapet od 2 000 mm** (nadsvětlík, vysoké pásové okno) = otvor **nad rovinou, čárkovaně** (ČSN). Mez
   je pevná v jádře (`LIFT_SILL_LIMIT`); nastavení ve stylu nebo pohledu jen na pokyn uživatele.
3. Výjimky po prvku jako Archicad: *Zobrazení v půdorysu* = automaticky / vždy řezem / nad rovinou
   (čárkovaně). *Vždy řezem* řeže i nadsvětlík a otvor pod rovinou (ve středu výšky).
4. Otvor **celý pod rovinou řezu** zůstává čárkovaný jako dosud (Z4); otvor ve stěně, která sama rovinou
   řezu neprochází (stěna celá nad nebo pod), se nezvedá.
5. Stěna v místě zvednutého otvoru se kreslí řezem (přerušená, ostění, zahnutí omítek, zateplení přes rám)
   stejnou skladbou jako zbytek stěny; pás vícepásové stěny se nemění (viz Otevřené).

## Otevřené

- **Místní rovina řezu (Revit Plan Region)**: oblast v půdorysu s vlastní výškou řezu (data v pohledu,
  příkaz, úchyty obrysu) – rozsah na samostatný krok; volba u otvoru pokrývá nejčastější potřebu.
- Pás vícepásové stěny podle zvednuté roviny (Z6: pás se bere z 1 000 mm) – až Z6 převezme rovinu řezu.
- Výšková kóta parapetu v půdorysu u okna nad rovinou řezu (dnes jen „výška (parapet)“ pod kótou šířky).
- Otvor pod rovinou řezu kreslit plnou tenkou čarou (pohled) místo čárkovaně – ČSN to tak má, Z4 rozhodlo
  čárkovaně; změna jen na pokyn uživatele.
