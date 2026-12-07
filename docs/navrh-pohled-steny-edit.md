# Návrh – úpravy povrchů stěn přímo ve výkresu obkladu (pohled na stěnu / místnost)

Stav: **schváleno uživatelem 2026-12-07** (výchozí rozsah = celá místnost, viz 2 a 4.1). Navazuje na `STAV-povrchy.md` (výkres obkladu, přepis zón
jedné stěny `covering.setZones` s `wallId` + `side`). Dnes jde v okně výkresu jen táhnout počátek spárořezu.

## 1. Jak to funguje v praxi

- **Revit:** povrch jedné stěny v interiérovém pohledu = *Split Face* (náčrt uzavřené smyčky, typicky
  vodorovná čára = výška obkladu) a *Paint* (vybrat materiál, klik na plochu). Platí vždy pro jednu plochu,
  kterou kliknu; výšky pásů se pak okótují v pohledu. Slabiny: výška se zadává náčrtem (snadno špatná výška,
  musí se kontrolovat), dělení je citlivé na změny stěny; obklad není vrstva, jen barva plochy
  ([Autodesk – Split Face a Paint](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-C968BF26-C425-4DAE-A93E-CEDA2C1224B7.htm),
  [Noble Desktop – obklad WC v pohledu](https://www.nobledesktop.com/learn/revit/adding-tile-finishes-to-restroom-walls),
  [VDCI – dělení zůstane při změně délky](https://vdci.edu/learn/interior-design/efficient-wall-finish-techniques),
  [Revit Ideas – křehkost](https://forums.autodesk.com/t5/revit-ideas/wall-tile-yes-no-instance-parameter/idi-p/13795153)).
- **Archicad:** přepis povrchu (Surface Override) v nastavení stěny – platí pro celou stěnu / stranu, ne pro
  pás; obklad ve výšce = vrstva složené stěny, „naskládané“ stěny, nebo 2D výplně v interiérovém pohledu;
  řezy dlaždic jen doplněk ([Graphisoft – přepis povrchu](https://support.graphisoft.com/hc/en-us/articles/28499412667793-What-is-the-easiest-way-to-apply-a-surface-override-on-walls-in-Archicad),
  [fórum – obklad stěny](https://community.graphisoft.com/t5/Modeling/Using-Different-Materials-On-A-Section-of-Wall/td-p/283708)).
  Přenos nastavení *kapátko / stříkačka* (Alt+klik nabere, Ctrl+Alt+klik předá).
- **Programy na koupelny** (Planner 5D, RoomSketcher, Live Home 3D): vyberu úsek stěny v pohledu a z katalogu
  mu dám jiný obklad; výšky obkladu, niky a zrcadla se řeší v pohledech stěn pro obkladače
  ([Planner 5D](https://planner5d.com/blog/how-to-decorate-a-bathroom/), [RoomSketcher](https://help.roomsketcher.com/hc/en-us/articles/360000978505-Bathroom-Wall-and-Floor-Finishes)).
- **Ardit:** veřejný popis úprav povrchů v pohledu jsem nenašel; ovládání držím podle principu Arditu z
  `koncepce-rozhrani.md` (klik = výběr, vlastnosti v info boxu, nastavení v liště okna).
- **Obkladač / projektant:** výška obkladu se volí podle celých řad (horní řada celá, ne úzký řez), podle
  nadpraží dveří / zárubně (typicky 2000–2100) nebo na celou výšku v koutě sprchy; stěny téže koupelny se
  běžně liší (sprcha do stropu, umyvadlo 1500, zbytek malba). Výkres obkladu = pohled každé stěny zvlášť
  s kótami výšek zón (máme).

Z toho plyne: **klik na plochu vybere zónu**, **výška obkladu tažením hranice s přichycením
na celé řady a na otvory** (lepší než náčrt v Revitu), stejný výsledek jedním příkazem pro AI.

## 2. Co bude v okně výkresu jít

| Akce myší | Výsledek | Příkaz (jeden krok Zpět) |
|---|---|---|
| Klik do pásu zóny na panelu stěny | vybere místnost + líc stěny + zónu; info box › Povrchy ukáže tu zónu (typ, od–do, vlastní zóny) | – (výběr) |
| Změna typu zóny v info boxu | typ jen této zóny | `covering.setZone` |
| Tažení vodorovné hranice zóny (výška obkladu) | nová horní hrana; náhled během tahu, kóta výšky u kurzoru, číslo jde napsat | `covering.setZone` (`top`) |
| Štětec: v liště okna vyberu typ, klikám do zón | každý klik obarví zónu typem (Revit Paint) | `covering.setZone` |
| Přetažení typu z palety typů v liště okna na zónu | totéž co štětec | `covering.setZone` |
| Pravé tlačítko / info box › Rozdělit zónu | rozdělí zónu ve výšce kliku (např. listela, sokl) | `covering.splitZone` |
| Info box › Sloučit s horní | odebere hranici, horní zóna převezme rozsah | `covering.removeZone` |
| Info box › Jako místnost | zruší vlastní zóny stěny | `covering.setZones` (`zones: null`, existuje) |
| Tažení křížku počátku spárořezu | beze změny | `covering.setOrigin` |

- **Přednost pod kurzorem:** křížek počátku > hranice zóny > plocha zóny > posun výkresu (tah do prázdna).
- **Rozsah úpravy (rozhodnutí uživatele 2026-12-07: „Celá místnost“):** výchozí úprava platí pro zóny
  **celé místnosti** – mění se všechny stěny, které nemají vlastní zóny. Jen pro kliknutou stěnu přepínačem
  v liště okna „Úpravy: místnost / stěna“ (pamatuje se), nebo jednorázově s Ctrl (obrácený rozsah). Úprava
  jedné stěny bez vlastních zón je založí ze zón místnosti a změní jen jednu zónu. Kliknutá stěna, která už
  vlastní zóny má, se upravuje vždy ve svých zónách (co vidím, to měním); info box napíše „2 stěny mají
  vlastní zóny – Sjednotit“ (`covering.clearOverrides`).
- **Přichycení výšky** (nastavitelné, Alt = bez přichycení, jinak po 1 mm): konec celé řady dlaždic
  zóny pod hranicí (horní řada celá), horní hrana otvorů a parapety v té stěně, výšky zón ostatních stěn
  místnosti (stejná výška obkladu dokola). Vodítko čárkovaně přes panel, popisek „celá řada 7“ / „nadpraží“.
- **Viditelnost přepisu:** panel stěny s vlastními zónami má u označení hvězdičku („B*“) jen v okně (ne na
  výkrese), vybraná zóna je zvýrazněná obrysem jako výběr v půdorysu.
- Platí v pohledu na jednu stěnu i v pohledu celé místnosti; podlaha a strop v druhé řadě: klik vybere
  místo, typ se mění stejně (`covering.assign`, existuje), hranice nemají.
- Výběr v okně výkresu nastaví i vybraný líc v půdorysu (`selection.face`), info box je ten stávající
  (`CoveringSection` / `FacePanel` rozšířený o vybranou zónu) – jedno místo pro nastavení.

## 3. Jádro a AI

- `covering.setZone` {roomId, wallId?, side?, index, typeId?, top?}: změní jednu zónu; s `wallId` bez přepisu
  přepis založí z zón místnosti. Kontrola `zonesError` (horní hrany rostou, poslední ke stropu); horní hrana
  mimo rozsah sousedních zón chybou (UI ji při tahu omezí).
- `covering.splitZone` {roomId, wallId?, side?, at, typeId?}: rozdělí zónu, ve které leží výška `at`
  (spodní díl dostane hranu `at`, horní původní typ, nebo `typeId`).
- `covering.removeZone` {roomId, wallId?, side?, index}: sloučí zónu s horní (poslední se slučuje se spodní).
- `covering.clearOverrides` {roomId}: všechny stěny zase podle místnosti.
- Dotaz `covering.faceZones` {roomId, wallId, side}: pásy zón (od–do, typ, vlastní ano/ne) a **doporučené
  výšky** pro hranici (konce celých řad, nadpraží, parapety, výšky jiných stěn) – AI tak umí „obklad do
  celých řad nad 1500“ stejně jako přichycení myší. Pásy počítá jádro (`zoneBands`), přichycení také jádro
  (`zoneSnaps`), okno jen kreslí a táhne.
- Zásah myší do zóny / hranice ve výkresu (panel → stěna, zóna, výška) počítá jádro jako `elevationOrigins`
  (`elevationZones`, `elevationZoneAt`).
- Krok AI ve `scenario-covering-*.test.ts`: koupelna – sprcha do stropu, za umyvadlem 1500 na celé řady,
  zbytek malba, kontrola ploch a výkazu.

## 4. Rozhodl Code (k potvrzení spolu s návrhem)

1. Rozsah úprav výchozí „celá místnost“ (rozhodnutí uživatele 2026-12-07); jedna stěna přepínačem v liště
   okna nebo s Ctrl. Stěna s vlastními zónami se upravuje ve svých zónách i v rozsahu místnosti (Code).
2. Štětec a přetažení z palety v liště okna (ne z Obsahu): typy stěn (malba, omítka, stěrka, obklad, sokl).
3. Přichycení výšky: celé řady, otvory, jiné stěny; po 1 mm; Alt vypne. Volba přichycení v liště okna.
4. Hvězdička u označení stěny s vlastními zónami jen na obrazovce, ne v tisku.
5. Ostění se dál řídí zónami líce (beze změny), ve výkresu se nekreslí.
6. Svislé dělení stěny (obklad jen v části délky, např. kout sprchy) **zatím ne**: model zón je výškový přes
   celou délku líce. Do té doby se řeší rozdělením stěny. Otevřené jako další krok (zóna s rozsahem `u0–u1`).

## 5. Testy, ukázka, nápověda (fáze 2)

- Testy jádra (příkazy, dotaz, zásah, přichycení) s názvem „navrh-pohled-steny-edit N: …“, e2e
  `vykres-obkladu-edit.spec.ts` (klik, štětec, tažení hranice, Ctrl+Z), scéna `pohled-steny-edit` nahoře
  v `samples/scenes.ts` (koupelna se třemi různými stěnami), nápověda v `napoveda/prvky/sparorez.md`.

## 6. Volné dělení líce stěny – plochy přes zóny (připomínky uživatele 2026-12-07, krok C)

Připomínka: „rozdělení stěn na segmenty i vodorovně i svisle nezávisle na ostatních stěnách … na jedné stěně
tři pruhy a na druhé jen dva … stěnu rozdělit i svisle, třeba uprostřed stěny čtverec, ať je to univerzální.“

**Praxe (krátký průzkum; Revit a Archicad z dokumentace v části 1, programy na koupelny z obecné znalosti,
bez ověřeného odkazu):**

- **Revit – Split Face + Paint:** na líci se načrtne čára nebo uzavřená smyčka (svislá čára = svislé dělení,
  obdélník = plocha uprostřed), každá vzniklá plocha se obarví zvlášť. Plocha nemá vlastní spárořez (vzor
  materiálu se zarovná jen ručně) a náčrt je vázaný na geometrii líce – po větší změně stěny se ztratí.
- **Archicad:** svislé dělení stěny přímo není; řeší se rozdělením stěny, přepisem povrchu celé strany nebo
  2D výplní v pohledu. Doplněk ArchiTiles a programy na koupelny (obkladačské CAD) pracují s **obkladovými
  plochami** na stěně: libovolný obdélník / mnohoúhelník, každá plocha má vlastní obklad a **vlastní počátek
  kladení**, plochy se kreslí v pohledu na stěnu s přichycením k rohům, oknům a hranám jiných ploch.
- **Obkladač / projektant:** typicky kout sprchy do stropu jen v části délky stěny (svislé dělení u rohu),
  zrcadlová nebo dekorační plocha uprostřed obkladu, listela jen nad umyvadlem; každá taková plocha má
  počátek kladení v ose (zrcadlo, umyvadlo) a na výkresu kótované hrany.

**Rozhodl Code (připomínka nečeká na potvrzení, nastavitelné):**

1. Model: výškové **zóny líce zůstávají** (pruhy celé stěny, každá stěna může mít vlastní – „tři a dva
   pruhy“ už jde přepínačem Úpravy › Stěna nebo Ctrl). Navíc **plochy přes zóny** (`CoveringRegion`,
   `room.coverings.wallRegions` po lících `wallId:strana`): obdélník u0–u1 × v0–v1 s vlastním typem
   a vlastním počátkem spárořezu (`tileOrigins` s klíčem `wallId:strana#p1`). Pozdější plocha leží nad
   dřívější. Obdélník pokryje svislé dělení, čtverec uprostřed i obklad jen v části délky; obecný
   mnohoúhelník zatím ne (otevřené).
2. **Logický odkaz (základ 14):** svislé hrany se ukládají jako vzdálenost od začátku nebo od konce líce
   (výchozí: od bližšího konce, příkaz `bind` to změní), výšky nad čistou podlahou, horní hrana `null` = ke
   stropu. Prodloužení stěny tak nechá kout sprchy v koutě; rozdělení stěny plochy zkopíruje na obě části
   (jako přepis zón).
3. **Svislé dělení** = jeden klik: plocha od místa dělení k **bližšímu rohu na celou výšku** (Revit Split
   Face svislou čarou); typ zóny pod kurzorem, nebo typ ze štětce. **Plocha** = tažení obdélníku. Obojí
   přichytává ke stejným bodům jako počátek spárořezu (rohy, střed, osa a hrany otvorů, parapet, nadpraží,
   hrany zón a ploch), Alt volně; po vytvoření se kreslení ukončí a plocha vybere.
4. Klik do plochy = výběr (info box › typ, hrany od začátku líce, výšky, Smazat plochu; Delete ve výkresu),
   štětec obarví, tažení hrany ji posune (náhled během tahu). Klik na úchyt počátku má přednost.
5. Výkres: plocha má obrys perem pohledu, kóty jejích hran v řadách otvorů (pod a vpravo od panelu),
   vlastní křížek počátku; plochy, 3D, výkaz ploch a dlaždic i rozpiska berou plochy z jednoho výpočtu
   (`covering/surfaces.ts`). Sokl se pod plochou nepočítá do délky zóny.
6. Ostění otvorů dál navazují na zóny líce, ne na plochu (jako část 4 bod 5); spárořez plochy nenavazuje
   přes roh (vlastní počátek).
7. Příkazy `covering.addRegion` / `updateRegion` / `removeRegion`, dotaz `covering.faceZones › regions`
   a `covering.originPoints` (záznam na plochu), `covering.setOrigin` s `region`; krok AI ve
   `scenario-elevation-zones.test.ts`, scéna `deleni-steny`, v domě kout sprchy v koupelně.
