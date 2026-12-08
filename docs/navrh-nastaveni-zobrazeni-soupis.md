# Nastavení zobrazení – soupis dneška (příloha návrhu)

Stav kódu k 2026-12-08 (commit `a5211ff`). Příloha k `navrh-nastaveni-zobrazeni.md`, část 1.
Cesty jsou vůči `packages/core/src/`. Zkratky ve sloupci „Odkud“:

- **G** = funkce grafiky (`style/graphics.ts`, 6 pater přepisů). Vrací pro celý prvek jednu sadu hodnot:
  pero řezu (`cutPen`), pero pohledu (`projectionPen`), pero vrstev (`layerPen`), barvu, typ čáry, výplň, šrafu.
- **S** = pole stylu (`Style` v `style/types.ts`), případně místní úprava pohledu.
- **P** = položka katalogu `DRAWING_PARTS` (`style/parts.ts`): umí jen zapnout a vypnout.
- **K** = konstanta `LINE_USE` / `ABOVE_PEN` (`line-type/uses.ts`): jedno místo v kódu, ale ne data.
- **N** = natvrdo v generátoru (číslo, podmínka na podrobnost, pevný typ čáry).

## Hlavní zjištění

1. **Funkce grafiky nezná části prvku.** Dostane jen fakta o prvku (kategorie, stav, typ, materiály) a vrátí tři
   pera. Které pero použije rám, sklo, oblouk nebo hranice jádra, rozhoduje generátor v kódu. Proto dnes nejde
   nastavit například tenčí oblouk dveří.
2. **Co se kreslí při které podrobnosti, je v kódu.** V generátorech je asi 45 podmínek typu „když je podrobnost
   hrubá“ (seznam dole). Styl je změnit neumí, jen 14 položek `DRAWING_PARTS` jde zapnout a vypnout.
3. **Čáry nad rovinou řezu obcházejí všech 6 pater.** Pero 5 a dvojčerchovaná čára jsou konstanty; z funkce
   grafiky se bere jen barva. Totéž platí pro zakryté hrany, osy a stopu řezu (typ čáry je konstanta).
4. **Okna a dveře mají pro grafiku jedinou kategorii „otvor“** (`opening/draw.ts:17`). Pravidlo ani styl
   nerozliší okno od dveří ani typ okna; výchozí pera kategorií „okno“ a „dveře“ v `presets/defaults.ts` se
   nikdy nepoužijí.
5. **Nastavení je na šesti různých místech** s různým dosahem: grafika kategorie (projekt, styl, pohled),
   `parts` (styl, pohled), `stairSymbol` (jen styl), `dimension` (jen styl), `paperSizes` (jen projekt),
   konstrukční zobrazení a průchozí materiál (jen okno aplikace, neukládá se, neplatí v řezu). K tomu jednotlivá
   pole stylu (`tileJoints`, `levelMarkFilled`, `terrainLabels`, `roomStamp`, `labels`) a dvě pole grafiky
   jen pro stěny (`endLines`, `refLine`).
6. **Velikosti značek jsou zčásti v mm modelu,** takže se s měřítkem nemění tak, jak říká základ 29 (kování
   v půdorysu, šipka posuvných dveří), a zčásti pevná čísla v mm na papíře (kroužek výstupní čáry, zlom, značka řezu).

## Stěny, desky, střechy, trámy

| Prvek a co se kreslí | Odkud dnes | Podle podrobnosti | Soubor |
|---|---|---|---|
| Stěna v řezu (půdorys i řez): obrys | G `cutPen`, barva, typ čáry | vždy | `wall/cut-lines.ts:37` |
| Stěna: hranice vrstev | G `layerPen` | N: jen střední a jemná | `wall/cut-lines.ts:43` |
| Stěna: hranice jádra | N: pero řezu | N: jen jemná | `wall/cut-lines.ts:46` |
| Stěna: plná výplň | G `fillColor` (Studie šedá `#d9d9d9` ve stylu) | vždy | `wall/draw.ts:24` |
| Stěna: šrafa vrstev | G `hatch` → šrafa materiálu; pero šrafy z materiálu nebo `layerPen` | N: ne při hrubé | `wall/draw.ts:34`, `wall/draw-hatch.ts:52` |
| Stěna: čelní čára volného konce | G `endLines` (pole grafiky jen pro stěnu) | – | `wall/draw.ts:59` |
| Stěna: značka referenční čáry | G `refLine`, pero `layerPen`, typ K osa | – | `wall/draw-extras.ts:50` |
| Stěna pod rovinou řezu | G `projectionPen` | – | `wall/draw-extras.ts:30` |
| Stěna nad rovinou řezu | K pero 5, dvojčerchovaná; barva G | – | `wall/draw-extras.ts:37` |
| Konstrukční zobrazení (vše / bez povrchů / jádro / jádro nosných) | volba okna aplikace, neukládá se; jen půdorys | – | `wall/draw-extras.ts:17`, `view/draw-view.ts:168` |
| Průchozí materiál (bez dělicí čáry) | volba okna aplikace | – | `view/draw-view.ts:169` |
| Deska v půdorysu: obrys, výplň | G `cutPen` / `projectionPen`; nad řezem K | N: stejné ve všech podrobnostech, bez vrstev | `slab/draw.ts:33` |
| Otvor v desce: obrys a kříž | G `projectionPen`; nad řezem K | – | `slab-opening/draw.ts:31` |
| Spárořez dlažby | S `tileJoints`; výchozí N podle podrobnosti | N | `style/types.ts:183` |
| Střecha v půdorysu: hrany (okap, hřeben, nároží, úžlabí) | G `projectionPen`; nad řezem K; řez G `cutPen` | – | `roof/draw.ts:91` |
| Deska, střecha, trám v řezu: obrys, vrstvy, jádro | společná funkce se stěnou (G + N jako u stěny) | jako stěna | `section/draw.ts:87` |
| Šrafa v řezu | G + materiál | N: ne při hrubé; příčně řezané dřevo ani při střední | `section/draw.ts:82` |
| Hrany za rovinou řezu | G `projectionPen` | – | `section/draw.ts:136` |
| Vzdálená oblast řezu | data `display.farArea` (patro 4) | – | `section/items.ts:33` |
| Trám v půdorysu | N: vodorovný pero pohledu, šikmý pero vrstev; osa N jen jemná (typ K osa) | N | `beam/draw.ts:76` |
| Řez dřevem a ocelí (kříž / výplň / šrafa) | N podle podrobnosti | N | `beam/csn.ts:18` |
| Značka a popis prvku krovu | P `beam.tag`, `beam.label`; pero vrstev, N plná čára | – | `beam/draw.ts:148` |

## Okna a dveře

| Co se kreslí | Odkud dnes | Podle podrobnosti | Soubor |
|---|---|---|---|
| Rám v půdorysu | G: hrubá jeden obdélník perem pohledu, jinak dva profily perem řezu | N | `window/plan-draw.ts:96` |
| Sloupek (svislý příčník) | G pero řezu | N: ne při hrubé | `window/plan-draw.ts:102` |
| Sklo (čára v ose rámu) | G pero pohledu | – | `window/plan-marks.ts:102` |
| Profily křídel | G pero pohledu; N odsazení 10 mm | N: jen jemná | `window/plan-marks.ts:113` |
| Dveřní křídlo (otevřené o 90°) | G pero řezu | – | `window/plan-marks.ts:50` |
| Oblouk otvírání | G pero pohledu a typ čáry prvku (stejné jako ostatní); P `window.planSwing` | – | `window/plan-marks.ts:56` |
| Posuvné křídlo a šipka | G; N velikosti šipky v mm modelu (60 / 30 / 90, nejvýš 250) | – | `window/plan-marks.ts:67` |
| Kování v půdorysu | G pero pohledu; P `window.planHardware`; N velikosti v mm modelu | – | `window/plan-hardware.ts:13` |
| Parapety | G pero pohledu; P `window.sills` | – | `window/plan-draw.ts:23` |
| Zábradlí francouzského okna | G pero pohledu | N: jen jemná | `window/plan-draw.ts:33` |
| Popiska okna O01, označení dveří D01 | G; P `window.tag`, `window.doorTag`; N kroužek 3,2 mm, mezera 3 mm | – | `window/plan-tags.ts:17` |
| Popiska dveří šířka / výška | G; P `window.doorLabel`; N formát čísla (nebere nastavení kót) | – | `window/plan-tags.ts:77` |
| Otvor nad rovinou řezu | K pero 5, dvojčerchovaná | – | `opening/draw.ts:51` |
| Otvor pod rovinou řezu | G pero pohledu; K čárkovaná | – | `opening/draw.ts:54` |
| Hranice „otvor je řezaný“ | N parapet nad 2 000 mm = nad řezem; přepis u otvoru (`planDisplay`) | – | `opening/plan-cut.ts:14` |
| Řez oknem: rám, příčník, křídlo dveří, práh | G pero řezu (N: pevný seznam dílů) | N: hrubá jen obdélník a osa skla | `section/fill-cut.ts:91` |
| Řez oknem: křídlo, parapety, kování | G pero pohledu; parapety P `window.sills` | – | `section/fill-cut.ts:123` |
| Řez oknem: sklo | G | N: střední osa, jemná obrys skla | `section/fill-cut.ts:122` |
| Pohled: rám, příčky, křídla, sklo | G pero pohledu | – | `window/section-proj.ts:89` |
| Pohled: značka otevírání | G; P `window.viewOpening`; zvenku K čárkovaná | N: hrubá jen hlavní směr | `window/view-marks.ts:126` |
| Pohled: kování | G; P `window.viewHardware`; N velikosti | N: hrubá jen klika, jemná i zámek | `window/view-marks.ts:84` |

**Stavební data otvoru, která už existují** (`window/types.ts`, `opening/jamb.ts`): rám (šířka, hloubka),
osazení v tloušťce stěny, ostění vně a uvnitř (rovné / s ozubem / šikmé), parapety, tloušťka křídla, práh,
překlad, přetažení vnějšího zateplení přes rám (`insulationOverlap`, výchozí 30 mm, typ i instance).
Povrchové vrstvy stěny (funkce „povrch“) se do ostění zalamují samy až k rámu. **Chybí:** zárubeň a obložky,
pouzdro posuvných dveří, volba „nezalamovat“; u tvarovaných otvorů a ostění s ozubem se omítka nezalamuje
a zateplení nepřetahuje (jiná cesta v kódu, `window/plan-gaps.ts`). Spára mezi rámem a ostěním (`joint`)
se v půdorysu nekreslí.

## Schodiště a zábradlí

| Co se kreslí | Odkud dnes | Podle podrobnosti | Soubor |
|---|---|---|---|
| Stupně a obrys pod řezem | G pero pohledu | – | `stair/draw.ts:63` |
| Část nad řezem | K pero 5, dvojčerchovaná | – | `stair/draw.ts:64` |
| Zlom (tvar) | S `stairSymbol.breakLine`; typ schodiště ho může přebít (`plan.cutLine`); N mezera 1 mm, zub 1,5 mm | – | `stair/draw.ts:87`, `stair/plan-marks.ts:16` |
| Výstupní čára, kroužek, šipka | S `walkOverLanding`; typ `walkline`; N kroužek 1 mm, šipka 3 mm | – | `stair/plan-marks.ts:14` |
| Popis n × h × b | S `label`; výška textu z velikostí na papíře | N: ne při hrubé | `stair/plan-labels.ts:43` |
| Čísla stupňů | S `numbers`, `numbering`; N výška 0,8 × popis | N: ne při hrubé | `stair/plan-labels.ts:96` |
| Podlaží nad (celé / od zlomu) | S `upper` | – | `stair/draw.ts:43` |
| Schodnice a nosníky, zakryté čáry | G; K čárkovaná | N: zakryté ne při hrubé; díly po podrobnostech | `stair/draw.ts:80`, `stair/parts/plan.ts:32` |
| Sloupky a patky | G; výplň / šrafa oceli N | N | `stair/plan-supports.ts:38` |
| Popis ramen v řezu | S `sectionLabel` | N: ne při hrubé | `stair/section-labels.ts:36` |
| Zábradlí: madlo | G pero pohledu; nad řezem K | N: osa, při jemné dvě čáry | `railing/draw.ts:85` |
| Zábradlí: sloupky | G | N: jen jemná | `railing/draw.ts:95` |

`stairSymbol` je jen ve stylu (pohled ho místně upravit neumí). Schodiště, zábradlí, otvor a místnost nemají
výchozí pera kategorie, berou základ 5 / 3 / 1.

## Kóty, popisky, značky

| Co se kreslí | Odkud dnes | Soubor |
|---|---|---|
| Kóta: čára, odkazové čáry, zakončení, číslo | S `dimension` (17 polí: zakončení, 3 pera, písmo, výšky, mezery, jednotky); výchozí z `paperSizes`; N typ čáry plná | `style/dimension-settings.ts`, `dimension/draw.ts:16` |
| Kóta otvoru: výška a parapet pod čarou | P `dimension.openingHeight`, `openingSill` | `dimension/opening-text.ts:28` |
| Kóta v řezu | S `dimension`; N čárka vždy „/“, mezera a pevná délka odkazové čáry se neberou | `section-dim/draw.ts:77` |
| Výšková kóta | G pero pohledu; `paperSizes.levelMark`, `levelText`; S `levelMarkFilled`; N rameno 1,6; formát N (m, 3 místa) | `level-dim/symbol.ts:11` |
| Výškové kóty parapetu a nadpraží | P `dimension.openingLevels` | `level-dim/draw.ts:41` |
| Kóta terénu | S `terrainLabels` | `level-dim/terrain.ts:81` |
| Značka typu stěny, popis skladby | G; N kroužek 1,25 / 0,95 × text; N plná čára | `tag/draw.ts:13`, `composition-tag/draw.ts:22` |
| Razítko místnosti | S `roomStamp`, `labels`; `paperSizes`; barva z kategorie místnosti | `room/draw.ts:69` |
| Odkaz popisky místnosti | P `room.tagLeader`; pero vrstev; N plná čára | `room/draw-leader.ts:25` |
| Čára 1,30 m v podkroví | pero vrstev; K hranice | `room/draw.ts:102` |
| Značka řezu v půdorysu | G (kategorie značka): tlustý konec pero řezu, tenká K stopa řezu; N velikosti | `section/mark.ts:20` |
| Úrovně podlaží v řezu | G pero pohledu; K čárkovaná; N přesahy 18 / 4 mm | `section/levels.ts:47` |
| 2D kresba | vlastní pero, typ a barva každé čáry (patro 1) | `drafting/draw.ts:40` |

## Elektro

| Co se kreslí | Odkud dnes | Soubor |
|---|---|---|
| Značka (čáry, výplně) | G: pero pohledu, barva skupiny legendy (data projektu); velikost `paperSizes.electroSymbol` nebo u prvku | `electro/draw-shapes.ts:43` |
| Popisek označení a výšky | S `labels.electroMarks`, `electroHeights`; N ne při hrubé; N řádkování | `electro/draw.ts:44` |
| Odkazová čára posunuté značky | pero vrstev; N ne při hrubé | `electro/draw.ts:99` |
| Rozvaděč | N vnitřní značky ne při hrubé | `electro/symbol.ts:39` |
| Stavba šedě ve stylu Elektro | pravidlo (data): šedá čára a výplň, bez šraf, pero řezu 3 | `electro/display.ts:21` |

## Podmínky na podrobnost v generátorech (hlídač je bude počítat)

`wall/draw.ts:34` · `wall/cut-lines.ts:43, 46` · `section/draw.ts:82` · `section/fill-cut.ts:60, 72, 116, 122` ·
`window/plan-draw.ts:96, 105, 117` · `window/plan-marks.ts:113` · `window/view-marks.ts:84, 88, 126` ·
`beam/csn.ts:18–29` · `beam/draw.ts:91, 98` · `beam/section.ts:106, 111` · `stair/draw.ts:82, 100` ·
`stair/draw-view.ts:65` · `stair/parts/plan.ts:32, 33, 43` · `stair/plan-supports.ts:39, 53` ·
`stair/section.ts:33, 61` · `stair/section-labels.ts:36, 62` · `railing/draw.ts:85` · `electro/draw.ts:99` ·
`electro/symbol.ts:46`. Žádný generátor se nerozhoduje podle měřítka (v souladu se základem 29).

## Kde se to dnes nastavuje v rozhraní

| Místo | Co umí | Soubor (`apps/web/src/ui/`) |
|---|---|---|
| Přepínač Studie / Projekt / Elektro, „(upraveno)“ a Vrátit | výběr stylu, návrat místních úprav | `ViewControls.tsx` |
| Panel Vrstvy – zaškrtávátka „co je vidět“ | 14 položek `DRAWING_PARTS`, zápis jako místní úprava pohledu | `DrawingParts.tsx`, `LayersPanel.tsx` |
| Info box stěny – Zobrazení | konce stěn, značka osy, „proč“ pro šest vlastností | `infobox/WallDisplay.tsx` |
| Info box schodiště – značka | 7 voleb značky ve stylu | `stair/StairSymbolSection.tsx` |
| Okno Nastavení kót | 17 polí kót stylu, písmo výkresu | `dimension-settings/` |
| Okno Pera a barvy | tabulka pero × měřítko | `bottom/PensDialog.tsx` |
| Nabídka Zobrazení ⋯ | konstrukční zobrazení, průchozí materiál, grafické přepisy, fáze | `bottom/look.tsx` |

Podrobnost stylu v rozhraní dnes nastavit nejde (z lišty odebrána 2026-11-26, „bude se nastavovat jinde“);
existuje jen příkaz `view.setDetail`. Okno pro úpravu pravidel grafiky zatím není.
