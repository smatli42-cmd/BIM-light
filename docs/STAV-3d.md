# Stav – 3D náhled (druhý paralelní proud)

Samostatná session ve vlastním worktree a větvi `claude/nahled-3d-4b94ee`. Jádro (`packages/core`) jen čte;
změny jádra si vyžádá od hlavní session (sekce níže). Sloučení do `main` přes PR po zelených testech a se
souhlasem uživatele.
PR: https://github.com/smatli42-cmd/BIM-light/pull/1 – sloučen do `main` 2026-11-27 se souhlasem uživatele (3D okno, desky, barva povrchu).

> Výpočet těles 3D je od 2026-12-22 v jádře (`packages/core/src/solids-3d/`), protože ho potřebuje i kresba 3D
> pohledu na výkrese (`STAV-vykresy.md`); ve webu zůstalo jen zobrazení. Cesty níže platily v době vzniku.

## Hotovo (krok 1 – 3D okno, 2026-11-27)

- **Výpočet těles** `apps/sandbox/src/view3d/` (bez three.js, testy Vitest):
  - `solids.ts` – každá vrstva skladby stěny je těleso s barvou svého materiálu; půdorys vrstvy po napojení
    z jádra (`wallGeometry` s rovinou řezu pod vším), výška z `wallHeight` (vazba na podlaží, odsazení,
    přesahy vrstev nahoru a dolů); přímé i obloukové stěny.
  - `slice.ts` – otvory a niky bez 3D booleovských operací: výška vrstvy se rozdělí na pásy podle parapetu
    a nadpraží, v pásu se od půdorysu odečte půdorys otvoru (2D rozdíl, knihovna polygon-clipping).
  - `edges.ts` – obrysové hrany jako v Archicadu: obrys spodku a vršku, svislé rohy, na hranici pásů jen
    hrany otvoru (žádná čára přes celou fasádu).
  - `scene-model.ts` – co je vidět: stěny **všech podlaží** podle stylu, vrstev a **filtru rekonstrukce
    aktivního pohledu**; otvor skrytý filtrem stěnu nevyřízne; napojení jen mezi zobrazenými stěnami.
- **3D okno** vpravo vedle půdorysu (`View3DWindow.tsx`, `viewer.ts`, three.js 0.171):
  - levé tlačítko otáčí, prostřední a pravé posouvá, kolečko přibližuje ke kurzoru; Přizpůsobit; Zavřít.
  - **Zobrazit vše ve 3D** (Ctrl+F4, navíc Shift+F4) a **Zobrazit výběr ve 3D** (F4) – klávesy i tlačítka
    ve spodní liště (mezi Konstrukčním zobrazením a Fází) a v hlavičce 3D okna.
  - klik na stěnu ve 3D ji vybere (modře) i v půdorysu, Shift+klik přidá / ubere, klik do prázdna zruší;
    stěna jiného podlaží přepne aktivní okno na její podlaží.
  - odkaz `?…&3d` otevře 3D okno hned po načtení.
- Testy: `view3d/solids.test.ts`, `view3d/edges.test.ts` (Vitest), `e2e/nahled-3d.spec.ts` (Playwright).

## Hotovo (krok 2 – desky ve 3D, 2026-11-27)

- `main` s deskami D1 + D2 sloučen do větve (bez konfliktů).
- `view3d/slab-solids.ts`: deska = vrstvy skladby od spodního líce nahoru (`slabLevels`), každá vrstva těleso
  s barvou materiálu; strop i podlaha. Viditelnost jako u stěn (vrstva „Desky“, filtr rekonstrukce, pravidla).
- Klik na desku ve 3D ji vybere v půdorysu (Shift přidá / ubere), F4 ukáže vybrané desky.
- Testy: `view3d/slab-solids.test.ts`, e2e „deska je ve 3D…“; ukázka `dum` má ve 3D stěny i desky.

- **Barva povrchu přes funkci grafiky** (požadavek 3 splněn v `main`, fffa6dd): barva ve 3D =
  `resolveGraphics(...).effect.surfaceColor ?? barva materiálu` pro stěny i desky; přebarví všechny vrstvy prvku.

- **Rekonstrukce u otvorů ve 3D** (`view3d/patches.ts`, jako záplaty v půdorysu): probourání (nový otvor
  ve stávající stěně) je v Bouracích pracích žlutý blok v místě otvoru; v plánovaném stavu otvor, ve
  stávajícím stavu celá stěna. Zazdívka se obarví, jen když pravidlo „nový“ dává barvu povrchu.
  Oprava 2026-11-27 po připomínce uživatele (v bouracích pracích byla vidět jen příčka).

- **Otvory v deskách ve 3D** (D3): viditelný otvor prořízne všechny vrstvy desek v `hostIds` po celé
  tloušťce (stejný `sliceLayer`); otvor skrytý filtrem rekonstrukce desku neprořízne. F4 na vybraný otvor
  v desce ukáže desky, které prořízne.

## Hotovo (krok 3 – rozsah 3D, 2026-11-27, krok a) dohody s uživatelem)

- **Rozsah podlaží** (nabídka v hlavičce 3D okna, jako Filter and Cut Elements in 3D v Archicadu):
  zaškrtávání podlaží (nejvyšší nahoře, nabídka zůstane otevřená, poslední podlaží nejde odškrtnout),
  rychlé volby Všechna podlaží / Jen aktivní / Aktivní a níž.
- **Ořezový kvádr** (tlačítko v hlavičce, jako Section Box v Revitu): zapne se kolem výběru (BX v Revitu),
  bez výběru kolem všeho + 300 mm; úchyty na středech stěn kvádru se táhnou myší (po ose stěny), po puštění
  se tělesa oříznou. Řez je **plný** (`view3d/clip.ts` ořízne hranoly přesně: výška + 2D průnik), barva
  materiálu jako řez v Archicadu – žádná dutá skořápka.
- Obojí je od kroku 4 nastavení uloženého 3D pohledu (viz níže).
- Testy: `view3d/clip.test.ts`, e2e `nahled-3d-rozsah.spec.ts`.

## Hotovo (krok 4 – uložený 3D pohled a průhlednost, 2026-11-27)

- 3D okno ukazuje **3D pohled z modelu** (`model.views3d`, View3d z jádra): styl, vrstvy, **vlastní filtr
  rekonstrukce**, rozsah podlaží a ořezový kvádr se mění příkazy `view3d.*` – jde to přes AI i Undo.
- **Lišta 3D pohledu** pod hlavičkou okna: výběr pohledu + Nový 3D pohled, Fáze 3D pohledu, Podlaží,
  Ořezový kvádr. Volba obrazovky zůstává jen: otevřené okno, který 3D pohled, F4 „jen výběr“.
- **Průhlednost povrchu** přes funkci grafiky (`surfaceTransparency`): bourání 50 % jako v Revitu, včetně
  záplaty probourání; sklo dál 35 % krytí z materiálu (`view3d/surface.ts`).

## Hotovo (krok 5 – lišta 3D okna podle Ardit Designeru, 2026-11-27)

- **Jádro** (malé změny s testy): View3d má navíc `projection`, `renderMode`, `sun` (stíny, ručně / podle
  data a času), `cutPlane` (bod + směr) a `grid`; příkazy `view3d.setProjection / setRenderMode / setSun /
  setCutPlane / setGrid`, `view3d.list` vrací i vypočtenou polohu slunce; migrace 25 → 26; krok v AI
  scénáři. Poloha slunce `core/src/sun/` (S-JTSK → zeměpisné souřadnice, algoritmus NOAA, SEČ / SELČ).
- **Lišta** (vpravo, jako Ardit): otáčet / posouvat (ruka) / přiblížit vše, **Persp. / Axon.**, režim
  **Materiály / Bílý model / Čárový / Skryté hrany / Skica** (kreslené hrany s přetažením), **Slunce
  a stíny**, **Procházka** (Shift+F3), **Ořez** (kvádr), **Řez** + výběr roviny, **mřížka**. Vlevo zůstal
  pohled, fáze a podlaží.
- **Řez ve 3D:** rovina ořízne tělesa (od kroku 5b přesně, plná řezná plocha), odříznutá část nevrhá stín
  ani nejde vybrat; svislý podle pohledu, nebo vodorovný 1,2 m nad podlažím; modrý úchyt rovinu posouvá.
- **Karta prvku** po podržení myši i ve 3D (stejná jako v půdorysu, `ElementCard`); „i“ vpravo dole ji
  vypne (stejné nastavení jako v půdorysu).
- **Procházka:** oko 1,6 m nad aktivním podlažím, W A S D / šipky, Shift rychleji, Q / E dolů / nahoru,
  tažení rozhlížení, kolečko krok, Esc konec; klávesy nejdou do půdorysu.
- Prohlížeč rozdělen: `camera-rig.ts`, `sun-light.ts`, `cut-gizmo.ts`, `handles.ts`, `grid.ts`, `walk.ts`,
  `sketch.ts`, `use-viewer.ts`, `use-hover-3d.ts`, `Toolbar3D.tsx`, `Sun3D.tsx`, `Cut3D.tsx`.

## Hotovo (oprava – výběr ve 3D nepřepíná podlaží, 2026-11-27)

- Klik ve 3D vybere prvek z libovolného podlaží a půdorys zůstane (dřív okno přeskočilo na podlaží prvku).
  Info box ukáže a mění vybraný prvek jiného podlaží. Test `e2e/nahled-3d-vyber.spec.ts`.

## Hotovo (krok 5b – kvalita 3D, 2026-11-27, hlášení uživatele „zobrazuje se to špatně“)

- **Hrany prvku jen na obrysu** (`view3d/element-edges.ts`): pásy všech vrstev prvku se sloučí, takže deska
  ze tří vrstev má hrany jen dole a nahoře a stěna jen obrys – vrstvy jsou vidět barvou v řezu.
- **Hrany uvnitř jiného tělesa se skryjí** (deska pod stěnou, styk stropu a zdi) – kontrola po kouscích
  150 mm, hrana na povrchu jiného tělesa zůstane.
- **Řez rovinou je přesný** (`clip-plane.ts`, jako ořezový kvádr): svislá a vodorovná rovina ořízne tělesa
  i povrchy, řezná plocha je plná v barvách vrstev (dřív jen ořez obrazu – dovnitř těles šlo vidět a desky
  vypadaly jako tenké pláty). Obraz se ořezává jen během tažení úchytu a u šikmé roviny; průsvitný obdélník
  roviny jen během tažení.
- **Bez prolínání stěny a desky** (`overlaps.ts`, hlášení uživatele 2026-11-27): obvodová stěna 1.NP
  prochází stropem 2.NP, tělesa se překrývala a plochy se při otáčení střídaly. Teď se těleso s nižší
  prioritou v místě překryvu vyřízne – **stěna má přednost před deskou** (fasáda i zateplení souvislé,
  deska končí na líci stěny).
- **Skica jemněji:** přetah 2 % délky (15–60 mm), odchylka konce ±4 mm.
- **Stíny:** výchozí vypnuté (beze změny), zapnuté měkké (PCF), menší bias a normalBias proti „akné“.
- Přesah desky v domě (465 / 315 mm) je správně: obdélník stěn jde od zadané čáry ven, deska končí v líci.

## Hotovo (krok 6 – povrchy místností ve 3D, 2026-11-27)

- Úpravy povrchů z jádra (`allSurfaces`, stejný zdroj jako výkaz povrchů) jako tenké plochy 1 mm před lícem
  (`view3d/surface-sheets.ts`, `sheets-mesh.ts`): barva a průhlednost přes funkci grafiky (`surfaceLook`,
  kategorie covering), plocha bez úpravy se nekreslí. Líc obloukové stěny po pruzích 200 mm.
- Filtr 3D pohledu: vrstva / kategorie covering, filtr rekonstrukce (místnost i stěna), podlaží, výběr F4
  (povrchy vybraných stěn), ořezový kvádr (přesný ořez trojúhelníků, `clip-triangles.ts`), rovina řezu.
- Jen v režimu **Materiály**; Bílý model, Skica, Skryté hrany a Čárový povrchy nekreslí. Plochy nejdou
  vybrat kliknutím (klik trefí stěnu za nimi).
- **Bez prolínání povrchů** (hlášení uživatele 2026-11-27): povrchy se kreslí s polygon offsetem dopředu
  (1 mm samotný na dálku nestačil – šum na lících příček), blízká rovina perspektivy se drží na 1/300
  vzdálenosti k cíli (přesnější hloubka); povrch obloukové stěny má pruhy po úhlech mřížky jádra
  (`gridCount`), stejně jako těleso stěny – tětivy se už nestřídají před lícem a za ním.
- Scéna `?ukazka=3d-povrchy`: dům, koupelna obklad do 1,5 m + dlažba, kuchyně béžová + dlažba, jinde bílá
  malba + vinyl.

## Hotovo (uložení stropu podle priority materiálů, 2026-11-27)

- Stěny a desky ve 3D berou výřezy z jádra (`junction/slab-wall.ts`, stejné pravidlo jako řez a výkazy):
  nosná ŽB deska prořízne jádro a vnitřní omítku stěny ve své výšce, zateplení jde přes čelo desky a desku
  ořízne. Dřívější „stěna má přednost“ (overlaps.ts) zůstává jen jako pojistka proti prolínání ploch.
  Podrobnosti v `docs/STAV-rezy.md`.

## Hotovo (krok 7 – skrývání ve 3D, dočasné skrytí / izolace, 2026-11-28, úkol koordinátora)

- **Panel Vrstvy řídí okno, ve kterém se pracuje:** po kliku do 3D okna má nadpis „Vrstvy · 3D“ a oko / zámek
  mění vrstvy 3D pohledu (`view3d.setLayerState`, nově i zámek – zamčenou vrstvu nejde ve 3D vybrat); jinak
  aktivní půdorys jako dřív. „Zrušit úpravy“ ve 3D vrátí vrstvy podle stylu; „Uložit jako styl“ jen v půdorysu.
- **Dočasné skrytí / izolace v okně** (Revit HH / HI / HR, Archicad Skrýt vybrané): příkazy jádra
  `view.hideTemporary`, `view.isolateTemporary`, `view.resetTemporary` pro půdorys, řez i 3D pohled (stejné
  `viewId`), dotaz `view.temporary`; `view3d.list` vrací i `layers` a `temporary`. Ovládání: **Alt+H / Alt+I /
  Alt+R**, info box › Zobrazení v okně, pravé tlačítko v půdorysu (u stěny, otvoru i mimo ně). Okno s dočasným
  stavem má tyrkysový rámeček s „Zobrazit vše“. Skrytý hostitel skryje i své otvory; skrytý prvek nejde vybrat.
- **F4 sladěno:** Zobrazit výběr ve 3D = dočasná izolace 3D pohledu (jde přes AI a Undo), Shift+F4 / bez výběru ji
  zruší. Dřívější stav obrazovky `only` zrušen.
- **Jen zobrazení:** dočasně skrytý i vrstvou skrytý prvek se nekreslí, ale v modelu pro výpočet zůstane – stěny
  pod skrytou střechou zůstanou dořezané (3D i řez), napojení stěn se při dočasném skrytí nemění.
- Testy: `core/src/view/temporary.test.ts`, `view3d/temporary-3d.test.ts`, AI scénář ve
  `scenario-view3d.test.ts`, e2e `skryti-3d.spec.ts`; scéna `?ukazka=krov-skryti` (krov, ve 3D vypnutá Střecha).

## Hotovo (krok 8 – Skrýt v pohledu, Zobrazit skryté prvky, paměť skrytí, 2026-11-28, požadavek uživatele)

- **Oprava paměti:** otevření 3D pohledu z Obsahu nebo ze záložky volalo „Zobrazit vše ve 3D“, které dočasné
  skrytí zrušilo – po přepnutí do půdorysu a zpět se skrytá střecha ukázala. Nově `open3D` otevře pohled tak,
  jak je uložený; dočasný stav ruší jen Shift+F4, Zobrazit vše a F4 bez výběru.
- **Trvalé skrytí v pohledu** (Revit Skrýt v pohledu – prvky): nepovinná položka `hiddenElements` v pohledu
  (půdorys, řez, 3D; bez migrace), příkazy `view.hideElements` / `view.unhideElements` (bez seznamu = vše),
  dotaz `view.hidden`, `view3d.list` vrací i `hiddenElements`. Jen zobrazení – napojení a ořezy zůstávají.
  Pohled si skrytí drží při přepnutí oken, zavření a otevření 3D okna i v uloženém projektu.
- **Lišta 3D okna:** ikona **Skrýt** (krychle přeškrtnutá; bez výběru šedá), **žárovka Zobrazit skryté prvky**
  (skryté červeně, ostatní bledé, červený rámeček okna; klik na červený prvek ho odkryje, Esc / druhý klik
  konec), nabídka **Skryté: n** (Odkrýt – Střecha 1…, Odkrýt vše).
- **Půdorys a řez:** info box › Zobrazení v okně má „Skrýt v pohledu“ a „Odkrýt vše“, stejně pravé tlačítko.
- Testy: `core/src/view/hidden.test.ts`, `view3d/reveal.test.ts`, AI scénář ve `scenario-view3d.test.ts`,
  e2e `skryti-pohled.spec.ts` (oprava paměti napřed jako padající test); scéna `?ukazka=skryti-pohled&3d`.

## Hotovo (oprava – Del ve 3D, 2026-11-29, připomínka uživatele „vyberu střechu ve 3D a Del ji nesmaže“)

- Když 3D okno nahradí jediné okno půdorysu (Obsah › 3D), plátno půdorysu s obsluhou kláves neběží – Del,
  Backspace ani Ctrl+Z ve 3D nic nedělaly (ve dvou oknech vedle sebe fungovaly přes půdorys). Nově je zpracuje
  3D okno samo společnou funkcí `editKey` (`interaction/keyboard.ts`): Del / Backspace = `selection.delete`
  s výběrem (stěny, desky, střechy, trámy, skupiny…; v režimu úprav skupiny vyloučí prvek jako v půdorysu),
  Ctrl+Z / Ctrl+Y = Zpět / Znovu.
- E2E `nahled-3d-smazat.spec.ts` (napřed padal): okna vedle sebe i 3D místo jediného okna – trám, střecha,
  deska, stěna, skupina; Ctrl+Z vrátí. Scéna `?ukazka=strecha-podlazi`.

## Hotovo (spáry obkladů a dlažeb ve 3D, 2026-12-07, úkol koordinátora)

- Spáry z jádra (`roomTiling`, stejná data jako dotaz `covering.joints`) jako čáry na povrchu obkladu / dlažby,
  2 mm před lícem (povrch je 1 mm) a s posunem hloubky v shaderu (`Materials.joint`, `JOINT_DEPTH_BIAS`),
  protože čáry nemají polygon offset jako povrchy (`view3d/joint-lines.ts`, `sheets-mesh.ts`). Spára po líci
  obloukové stěny jde po tětivách mřížky jádra (stejně jako povrch), svislá zůstane úsečkou.
- Barva a pero z funkce grafiky (kategorie covering, barva spáry typu = vlastní výchozí, jako v půdorysu);
  vypnutá vrstva povrchů nebo pravidlo „skrýt“ spáry skryje. Jen na plochách, které 3D ukazuje (filtr stěn,
  podlaží, F4 / izolace); ořezový kvádr a rovina řezu oříznou i spáry (`cutSegments`).
- **Přepínač Spáry** v liště 3D okna vedle mřížky; jádro: nepovinné `View3d.tileJoints` (bez migrace),
  příkaz `view3d.setTileJoints` (null = podle stylu), `showsTileJoints3d`, ve `view3d.list` `tileJoints`
  a `tileJointsSet`; krok v AI scénáři spárořezu. Test hook `scene().joints / jointMeshes`.
- **Výkon (měřeno 2026-12-07, Vitest, scéna `sparorez-3d`: hala 6 × 4,9 m mozaika 100×100 ≈ 2 900 dlaždic +
  koupelna):** jádro dřív u každé plochy ořezávalo každou dlaždici (kusy pro počty) – ~65 ms na halu při
  každé změně modelu. Kusy a počty v `tileLayout` jsou teď líné (gettery, spočítají se až při čtení počtů),
  spáry 3D tak stojí **1–4 ms** na změnu modelu (206 spár, 14 sítí = jedna síť úseček na plochu). Počítá se
  jen při změně modelu / pohledu (`useMemo` jako povrchy); otáčení kamery nic nepřepočítává, GPU kreslí
  14 volání LineSegments.
- Testy: `view3d/joint-lines.test.ts` (počet = covering.joints, barva z grafiky, odsazení, volba pohledu,
  ořez, oblouk), `view-3d/look.test.ts`, `ai/scenario-tiling.test.ts`, e2e `nahled-3d-spary.spec.ts`
  (počet čar = dotaz, tlačítko, Ctrl+Z, režimy). Nápověda `docs/napoveda/prvky/sparorez.md`.
- Scéna `?ukazka=sparorez-3d&3d`.

## Co zkusit

- `?ukazka=krov-skryti&3d` → klik do 3D okna, panel Vrstvy (3D) › oko u Střechy; vyber krokev ve 3D a Alt+H;
  Shift+klik na dva trámy a Alt+I (izolace); „Zobrazit vše“ v rámečku nebo Alt+R. V půdorysu rámeček přes
  vazbu, pravé tlačítko › Izolovat výběr.

- `?ukazka=3d-povrchy&3d` → Řez › Vodorovný (nad podlažím): podlahy vinyl a dlažba, malby, obklad koupelny
  do 1,5 m; přepni na Skicu – barvy povrchů zmizí.

- `?ukazka=3d-lista` → Obsah → 3D: dům v axonometrii ve Skice se stíny 21. 6. v 15:00 a svislým řezem.
  Přepínej Persp. / Axon. a režimy, ☀ Slunce: datum a čas (stíny se pohnou), Řez: táhni modrý úchyt,
  vodorovný řez; mřížka; podrž myš nad stěnou (karta); Shift+F3 procházka (W A S D, Esc).

- `?ukazka=dum&3d` → v liště 3D okna **Fáze ›** Bourací práce: bourané žlutě a poloprůhledně, půdorys
  beze změny; **3D ›** Nový 3D pohled – má vlastní nastavení; Ctrl+Z vrátí změnu kvádru.
- `?ukazka=dum&3d` → v liště 3D okna **Všechna podlaží ›**: odškrtni 2.NP; **ořezový kvádr** (ikona
  krychle s tečkami): táhni horní modrý úchyt dolů – řez domem ve výšce parapetů. Vybraná stěna + kvádr =
  kvádr jen kolem ní.
- `?ukazka=desky-otvory&3d` – otvory v deskách (prostup, schodiště) proříznou strop i podlahu.
- `?ukazka=dum&3d` → spodní lišta **Přepisy** (kombinace) → *Fáze – bourací práce*: bouraná příčka zežloutne
  v půdorysu i ve 3D a v nosné zdi je žlutě probourání dveří 900 × 2100.

- Uživatel vyzkoušel 2026-11-27: „3D náhled funguje“ (lokálně, `?ukazka=dum&3d`).
- `…/BIM-light/?ukazka=desky&3d` a `?ukazka=desky-kresleni&3d` – stropy a podlahy ve 3D; klik na desku ji
  vybere; nakresli novou desku nástrojem S a hned je ve 3D.
- `…/BIM-light/?ukazka=dum&3d` – dům ve 3D: obě podlaží, zateplení (barvy vrstev v ostění), okna a nika,
  oblouková příčka. Otáčet levým tlačítkem, posouvat pravým, kolečko.
- Ve spodní liště **Fáze** → Plánovaný stav: bouraná příčka zmizí i ve 3D; Stávající stav: nové příčky zmizí.
- Panel **Vrstvy**: skrýt vrstvu stěn → zmizí i ve 3D.
- Vybrat stěnu v půdorysu → **F4** (jen ona), **Shift+F4** zpět celý dům. Kliknout ve 3D na desku nebo
  stěnu 2.NP → vybere se, půdorys **zůstane** na svém podlaží a info box ji ukáže a mění (typ, horní hrana).

## Rozhodl Code (k potvrzení)

- **Nástroj ve 3D** (připomínka uživatele 2026-12-01, e2e `nastroj-3d.spec.ts`): ve 3D fungují jen Výběr, Trám
  a Spojit prvky (`view3d/tool-3d.ts`). Aktivace 3D okna s jiným nástrojem přepne na Výběr (Revit: nástroj, který
  v pohledu nejde, se v něm nedá použít); takové nástroje jsou v paletě i v liště úprav zašedlé s bublinou „ve 3D
  zatím nejde“, klávesa nebo jiná cesta k nim ve 3D ukáže hlášku a nechá Výběr. **Návrat do půdorysu** (klik do
  okna, zavření 3D) vrátí nástroj, který tam byl (Archicad pamatuje nástroj po okně) – jen když ve 3D zůstal
  Výběr; nástroj zvolený ve 3D (Trám, Spojit) zůstává. Kurzor 3D okna: šipka u Výběru, kříž u Trámu a Spojit.
  Úpravy výběru (Přesunout, Kopírovat, Otočit…) ve 3D zatím také nejdou (čekají body v půdorysu).

- **Knihovna three.js** (nejrozšířenější WebGL knihovna, MIT, umí i export glTF pro 3ds Max – rozhodnutí 14);
  na 2D rozdíl mnohoúhelníků **polygon-clipping** (MIT). WebGPU render (rozhodnutí 14) až v etapě render.
- **Ctrl+F4 si v Chromu bere prohlížeč** (zavře kartu), proto navíc **Shift+F4** = Zobrazit vše ve 3D.
  V desktopové verzi (Tauri) Ctrl+F4 projde.
- Myš jako OrbitControls: levé otáčí, prostřední i pravé posouvá (Archicad: prostřední posun, Shift+prostřední
  otáčení – lze přepnout podle přání).
- 3D okno je volba obrazovky (jako rozvržení oken), ne data modelu – nejde přes příkaz; stav drží
  `view3d/state.ts` vedle Session.
- 3D pohled má **vlastní** styl, vrstvy a filtr rekonstrukce (jako každý pohled v Revitu, 3D okno
  v Archicadu); dřív bral filtr aktivního okna. F4 bez výběru = vše.
- Ovládání rozsahu je v **liště pod hlavičkou 3D okna** (v hlavičce se nevešlo a nabídky by se ořízly).
- **Skrývání ve 3D (krok 7):** panel Vrstvy řídí aktivní okno (3D, jinak půdorys) jako v Archicadu – rychlé
  přepínače kategorií v liště 3D okna nepřidány (lišta je plná a vrstvy dělají totéž). Povrchy místností jsou ve
  vrstvě **Desky** (kategorie covering) – samostatná vrstva Povrchy by chtěla migraci, viz Otevřené.
- **Dočasné skrytí je uložené v pohledu** (nepovinná položka `temporary`, bez migrace) a jde do Undo – Revit ho
  při zavření projektu zahodí, tady zůstane, dokud se nedá Zobrazit vše. Klávesy **Alt+H / Alt+I / Alt+R**
  místo Revitových HH / HI / HR (H je nástroj Střecha, jednopísmenné zkratky nemají dvojice). Kóty, popisky,
  značky řezů a výškové kóty zůstávají vidět i v izolaci (nejsou to prvky modelu); značka typu stěny jde se stěnou.
  Dočasné skrytí v izolaci prvek z izolace odebere (Revit). Po Skrýt se výběr zruší.
- Skrytý prvek se v půdorysu dál přichytává (přichytávání zatím dočasné skrytí nezná).
- Barva ve 3D = barva materiálu, přepíše ji jen pravidlo / styl s „barvou povrchu“ (ne výplň řezu);
  uživatel souhlasí 2026-11-27.
- Výběr ve 3D zvýrazní prvek barvou výběru (akcent rozhraní), ne obrysem.
- Typ s více výškovými pásy: vrstvy ve 3D zatím podle pásu v rovině řezu přes celou výšku (viz níže).

- **Priorita průniku ve 3D:** stěna > deska (v Archicadu podle materiálu; až budou priority materiálů,
  vezme se z nich – pak by nosný strop mohl projít obvodovou zdí až pod zateplení).
- **Lišta 3D (krok 5):** Ctrl+Y pro Řez (jako Ardit) se nepoužije – v BIM-light je Ctrl+Y Znovu.
  Režim Skica bere stíny podle nastavení slunce (nezapíná je sám). Bílý model a skica mají mírný vlastní jas,
  aby plochy na slunci byly skoro bílé. Natočení georeference = úhel osy Y projektu od severu po směru
  hodin (od azimutu slunce se odečítá; slunce podle data se napřed převede ze skutečného severu na sever sítě S-JTSK). Bez georeference (S-JTSK 0, 0) se slunce počítá pro střed ČR.
  Mřížka je ve výšce aktivního podlaží (2 mm pod ním, aby podlaha neblikala). Otáčet / posouvat a procházka
  jsou ovládání kamery, ne data pohledu. Ukázkový dům (`house.ts`) beze změny – nastavení je ve scéně
  `3d-lista` (dům se pak nemusí měnit kvůli e2e testům výchozího 3D).

- **Spáry ve 3D (2026-12-07):** přepínač je volba **3D pohledu** v liště (jako mřížka), ne jen stylu – Revit má
  modelové šrafy ve Viditelnosti / grafice pohledu, Archicad spárořez povrchu v 3D okně; bez volby platí styl
  pohledu jako v půdorysu (`style.setTileJoints`: střední a jemná podrobnost ano, Studie ne). Spáry jsou
  v režimu **Materiály, Bílý model a Skryté hrany** (Revit kreslí modelové vzory i ve skrytých čarách),
  v **Čárovém** ne (prosvítaly by stěnami) a ve **Skice** ne (má vlastní kreslené hrany). WebGL kreslí čáry
  vždy 1 px, takže **pero** se zatím jen nese v datech (`JointLines.pen`) – silné čáry až s exportem / renderem.
  Spáry nejdou vybrat kliknutím (klik trefí stěnu, jako u povrchů). Plocha bez spár (úzké ostění menší než
  dlaždice) nemá síť.

## Přírůstková scéna (2026-12-22, nálezy 55-1 a 56-1)

Po změně modelu se přepočítají a do grafické karty pošlou jen změněné prvky; vzhled zůstává.

- **Řetěz:** záznam prvku → *vstupy* (vše, co výpočet přečetl) → tělesa → sítě. Každý stupeň pracuje, jen když se
  jeho vstup liší. Model je neměnný, takže stejný objekt = stejná data; po Zpět / Znovu sedí totéž pravidlo.
- **Tělesa (`SolidScene`, jedna na okno):** klíč je id prvku. Střecha, trám, schodiště, zábradlí, skříň, předmět,
  pracovní deska a výplň otvoru mají vstupy **zapsané automaticky**: výpočet dostane model, který si pamatuje
  přečtené záznamy. Nová závislost v jádře se tak neztratí. Stěna a deska mají vstupy z jádra (výškové pásy napojení,
  výška, výřezy desek, otvory) porovnané hodnotou, protože jádro je počítá pro celý model najednou.
- **Co se šíří na sousedy:** stěna → napojené stěny, desky, do kterých zasahuje, a její okna; otvor → hostitel;
  deska → stěny, které prořízne, a schodiště s podlahou; střecha → připojené stěny, stropy a skříně pod šikminou;
  skříň → předměty v ní a pracovní deska. Skupina a sestava samy tělesa nemají, mění své členy.
- **Celek se přepočítá** při změně typů, skladeb, materiálů, podlaží, stylu, vrstev, pravidel a fáze. Do grafické karty
  i pak jde jen to, co vyjde jinak (změna barvy vymění materiál, geometrie zůstane).
- **Bez přepočtu těles:** slunce, mřížka, projekce, režim zobrazení, kamera, dočasné skrytí a izolace.
- **Ořezový kvádr, řez, barva povrchu, úprava skupiny a Zobrazit skryté** jsou převody těleso → těleso s pamětí:
  nezměněné těleso dá tentýž výsledek. Povrchy a spáry se drží po místnostech, přetření a šrafy po prvku.
- **Grafická karta (`GpuScene`):** prvek → skupina sítí; síť se vymění, jen když se liší tvar tělesa. Hrany prvku závisí
  i na tělesech, která se ho dotýkají (skrývají se uvnitř nich), proto mají vlastní klíč. Co zmizí, hned se uvolní.
- **Kód:** `scene-cache.ts` (celek), `scene-solids.ts` + `scene-kinds.ts` (nový druh s tělesem = řádek tam), `scene-track.ts`
  (zápis vstupů), `scene-rooms.ts`, `scene-faces.ts`, `gpu-scene.ts` + `element-node.ts`.
- **Pojistka:** testy porovnávají scénu po každém kroku (i Zpět / Znovu) se scénou od nuly a počítají vytvořené objekty.

Výsledek na zkušebním modelu (`testing/big-model.ts`: 212 stěn, 112 otvorů, 48 skříní, 120 židlí; stejné jádro, bez
prohlížeče; čas od změny po hotové sítě):

| Změna | Dřív | Teď | Nové sítě dřív → teď |
|---|---|---|---|
| židle | 1 777 ms | 31 ms | 1 273 → 2 |
| skříň | 1 630 ms | 57 ms | 1 273 → 3 |
| otvor | 1 660 ms | 166 ms | 1 273 → 2 |
| stěna | 1 559 ms | 338 ms | 1 273 → 10 |
| název místnosti | 1 848 ms | 13 ms | 1 273 → 0 |

Po 400 změnách zůstává 1 273 sítí a paměť se ustálí (90 MB s plnou historií Zpět). 12 snímků 3D (dům ve všech
režimech, povrchy, krov, kuchyň, po změnách) je před a po shodných na pixel.

**Rozhodl Code (k potvrzení):** zámek vrstvy ve 3D platí i pro okna a dveře (dřív šly vybrat i v zamčené vrstvě);
zvýraznění výběru zůstane i po přepnutí režimu zobrazení.

**Rozhodl Code 30. 12. 2026 (k potvrzení):** bourané je ve 3D žluté a průsvitné u všech druhů prvků; izolované okno
nebo dveře je vidět i bez stěny (Revit); ruční rovina řezu míří na střed stavby, ne terénu; po ztrátě grafického
kontextu se okno obnoví samo. Podrobně `revize/2026-12-30-vzhled-a-3d.md`.

## Potřebuji od hlavní session (změny jádra)

1. **Exportovat `visibleWalls`** z `view/index.ts` (teď je jen interní). 3D si filtr skládá sám
   (`scene-model.ts`) a nedělá „rejoinOrphans“ (napojení konce na zobrazený konec po skryté stěně).
2. **Geometrie vrstev po výškových pásech:** `wallGeometry` vrací vrstvy jen pro pás v rovině řezu. Pro 3D
   by se hodila varianta pro zadaný pás (`wallGeometry(model, wall, cutPlane, bandIndex)` nebo
   `wallBandGeometry`), aby sokl / parapetní pás měl ve 3D svou skladbu.
3. ~~**Barva povrchu ve 3D přes funkci grafiky**~~ – hotovo (main fffa6dd) (základy 11, 30; jako „Override Surface“ v Archicadu /
   filtry pohledu v Revitu): do efektu pravidla a grafiky kategorie přidat položku `surfaceColor`
   (barva povrchu 3D, `null` = barva materiálu) s „proč“ a ve schématu balíčku stylů (`package-schema.ts`).
   Oddělit od `fillColor` (výplň řezu je ve Studii šedá – 3D by zešedlo). Pak 3D vezme barvu z
   `resolveGraphics(...).effect.surfaceColor ?? barva materiálu` a pravidlo „bourané žlutě“ platí i ve 3D.
4. ~~**Sytější žlutá bourání ve 3D:**~~ hotovo (main 850f562, `#f2c200`, ve 3D ověřeno). `surfaceColor` pravidla „Bourání žlutě čárkovaně“ `#fff3b0` splývá
   s omítkou `#d8cfc0` – probourání ani bouraná příčka ve 3D nejsou vidět (uživatel 2026-11-27). Návrh
   `#f2c200`, výplň řezu v půdorysu nechat světlou. Posláno hlavní session.
5. ~~**Průhlednost povrchu ve 3D**~~ hotovo (main 6ec4101) (`surfaceTransparency` v efektu pravidla, bourání 50 %, jako Revit) –
   posláno 2026-11-27.
6. ~~**3D pohled v jádře**~~ hotovo (main 6ec4101), 3D okno přepojeno (druh pohledu: styl, filtr, vrstvy, `storeyIds`, `sectionBox`; příkazy
   `view3d.create / setStoreys / setSectionBox / rename`, dotaz, scénář AI) – posláno 2026-11-27. Pak 3D okno
   přepojit z `view3d/state.ts` na data pohledu.
7. **Dotaz pro AI** (základ 15) `queries/` – např. `model.solids` / `view3d.bounds`, až bude 3D potřebovat AI
   (zatím není potřeba: 3D okno nic v modelu nemění).

## Otevřené / další kroky

- Zobrazit skryté prvky v **půdorysu a řezu** (červená kresba skrytých, klik odkryje) – dnes jen seznam
  v info boxu (Odkrýt vše); seznam jednotlivých skrytých v půdorysu. Model se po obnovení stránky v sandboxu
  nenačítá ze sezení (skrytí se drží v uloženém projektu, ne v obnovené ukázce).
- Skrývání: samostatná vrstva **Povrchy** (dnes ve vrstvě Desky), přichytávání bez dočasně skrytých prvků, Skrýt
  kategorii (Revit HC / IC), místnosti ve 3D.

- Povrchy ve 3D: ~~spárořez~~ hotovo 2026-12-07; výběr / karta povrchu kliknutím ve 3D. Spáry: silné čáry
  podle pera (fat lines), řídnutí husté mozaiky na dálku (moaré při pohledu pod ostrým úhlem).
- **Úpravy myší přímo ve 3D** (táhnout uzly, hrany, výšky; pokyn uživatele 2026-11-27 – samostatná
  kategorie, až ke konci). Teď se ve 3D jen vybírá a mění přes info box.
- **Další kroky lišty podle Arditu** (zapsáno na pokyn 2026-11-27):
  - **Studie oslunění** – stíny po hodinách (např. 8–18 h) jako animace a jako výkres na list.
  - **Kamera** (Ctrl+Alt+F3) – dvoubodová perspektiva (svislice svisle), pohledy podle světových stran,
    figurka (pohled z místa).
  - **Scény** (ikona filmového pásu) – uložené pohledy kamery s nastavením, přehrávání jako animace.
  - **Řez A / Řez B** v nabídce Řezu – až budou řezy v jádře: rovina z uloženého řezu, hloubka, výplně
    řezu, výškové kóty v řezu, pohled na řez, uložit jako scénu.
  - Místnosti ve 3D (průhledné objemy v barvě místnosti) – až bude jádro místností v `main` (dá vědět
    hlavní session).
- Skrýt podlaží, průsvitnost výběru, materiály s texturou, export glTF/USD (rozhodnutí 14).
- Bundle sandboxu narostl o three.js (~600 kB); později načítat 3D okno až při otevření (dynamický import).
