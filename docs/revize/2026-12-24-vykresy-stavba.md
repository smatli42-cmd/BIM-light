# Revize výkresových výstupů a stavebních prvků 2026-12-24

Rozsah: `packages/core/src` – výkresy (`sheet`, `pdf`, `dxf`, `drafting`, `symbol`, `room-elevation`, `section`, `hidden-lines`,
`view-3d-drawing`, `label`, `schedule`, `dimension`, `element-dims`, `outline2d`) a stavební prvky (stěny až po materiály)
s příkazy a dotazy, `packages/ifc`. Podezření je chyba až tehdy, když ji dokáže test, který padá.

## Nálezy

| Id | Kde | Co bylo špatně | Stav |
|---|---|---|---|
| RV-1 | `commands/sheet/fit.ts` | „Nejmenší formát“ posunul kresby a texty, ale značky 2D na výkrese nechal ležet mimo nový list | opraveno |
| RV-2 | `pdf/svg.ts` | Logo SVG v PDF převzalo čárkování předchozí čáry výkresu; čára s nulovou tloušťkou se vytiskla jako vlasová | opraveno |
| RV-3 | `sheet/export-plan.ts` | Výkresy „A“, „A“ a „A (2)“ daly dva soubory stejného jména – při exportu by jeden přepsal druhý | opraveno |
| RV-4 | `commands/sheet/title-block.ts` | Kopie vlastního razítka ztratila posun od rohu rámečku, na výkrese skočila do rohu | opraveno |
| RV-5 | `drafting/ops/join.ts:54` | Spojit dvě úsečky, které se překrývají a mají společný konec, zkrátilo kresbu (10 m a 5 m daly 5 m) | opraveno |
| RV-6 | `commands/dimension/set-value.ts:93` | Přepis čísla kóty posunul i zamčenou 2D kresbu | opraveno |
| RV-7 | `ifc/roof.ts` | Šikmá střecha v IFC neměla otvory pro vikýř, komín a střešní okna ani ořez v napojení střech (ukázka s vikýřem 43,1 místo 34,1 m³) | opraveno |
| RV-8 | `ifc/slab.ts` | Plochá střecha v IFC neměla spádovou vrstvu, byla rovná (49,0 místo 56,1 m³) | opraveno |
| RV-9 | `covering/tiles.ts` | Počet dlaždic a obkladů se počítal z jiné plochy, než jaká je obložená | opraveno |
| RV-10 | `schedule/source-slabs.ts` | Objem ploché střechy ve výkazu desek byl bez spádového klínu | opraveno |
| RV-11 | `slab/geometry.ts`, `flat-roof/layer-ranges.ts`, `composition-tag/content.ts` | Vlastní nejmenší tloušťka spádové vrstvy se nepromítla do tloušťky ve výkazu, do rozsahu „100–220“ a do nadpisu popisu skladby | opraveno |
| RV-12 | `schedule/quantities.ts` | Vrstva stěny prodloužená nahoru nebo dolů (sokl, izolace přes strop) měla ve výkazu jen výšku stěny | opraveno |
| RV-13 | `schedule/source-slabs.ts`, `schedule/quantities.ts` | Kde se kryje otvor se stěnou nebo strop s oknem přes dvě podlaží, odečetla se plocha nebo objem dvakrát | opraveno |
| RV-14 | `schedule/source-sanitary.ts` | Filtr výkazu zařizovacích předmětů podle místnosti nevybral nic | opraveno |
| RV-15 | `schedule/source-groups.ts` | Výkaz skupin započítal do počtu prvků i vyloučené členy | opraveno |
| RV-16 | `schedule/quantities.ts` | Okno ve štítu, které zasahuje nad střechu, ubralo celou plochu místo části ve stěně | opraveno |
| RV-17 | `label/condition.ts` | Podmínka řádku popisky porovnávala nezaokrouhlené číslo, takže „= 2,5“ neplatilo pro vypsaných 2,5 | opraveno |
| RV-18 | `schedule/fields.ts` | Zaokrouhlení půlek: 1,005 dalo 1,00 místo 1,01 | opraveno |
| RV-19 | `schedule/compute.ts:133` | Vyloučený člen skupiny změní ve výkazu i sousedy: délky napojených stěn (3,15 místo 3,30), plochu místnosti (0 místo 12 m²) a pozice trámů. Oprava: řádky počítat z celého modelu a vyloučené jen vynechat | opraveno |
| RV-20 | `commands/section/duplicate.ts` | Kopie automatického pohledu zdědila automatiku a přeskočila na jinou stranu domu | opraveno |
| RV-21 | `wall/split-refs.ts` | Kóta v pohledu přes celou stěnu po rozdělení stěny ukázala jen délku první části (6000 → 2000) | opraveno |
| RV-22 | `commands/level-dim/level-dim.ts` | Změna odkazu výškové kóty z okna na jinou hranu posunula praporek o metry | opraveno |
| RV-23 | `commands/level-dim/openings.ts`, `terrain.ts` | „Okótovat otvory / terén“ dávalo kóty do jiné skupiny anotací než jednotlivá kóta | opraveno |
| RV-24 | `commands/level-dim/plan.ts` | Posun kóty terénu navázané na roh nic neudělal | opraveno |
| RV-25 | `level-dim/opening.ts` | Skrytá stěna dál „zakrývala“ okno: vykreslené okno nešlo okótovat | opraveno |
| RV-26 | `section/edge-level.ts` | Úchop parapetu v řezu ukazoval výšku od spodku stěny, info box od podlaží | opraveno |
| RV-27 | `commands/section/shape.ts` | Úprava pohledu dovolila zalomenou čáru, založení ne | opraveno |
| RV-28 | `section/pick.ts` | Výběr rámečkem zprava v řezu vybral střechu i v prázdném místě nad ní | opraveno |
| RV-29 | `section/content.ts`, `section-dim/value.ts` | Délková kóta v šikmém řezu kolísala o 1 mm (424 × 425) | opraveno |
| RV-30 | `commands/view-3d/look.ts` | Slunce přijalo neexistující datum a čas (31. 2., 99:99) | opraveno |
| RV-31 | `level-dim/terrain-section.ts` | Kóta terénu přesně na zalomení řezu se neukázala | opraveno |
| RV-32 | `commands/level-dim/level-dim.ts`, `commands/section-dim/section-dim.ts` | Kóta v řezu šla navázat na bod 2D kresby jiného řezu | opraveno |
| RV-33 | `hidden-lines/raster.ts` | Barevná perspektiva na výkrese: podlaha a stěna přes spodní okraj obrazu neměly barvu | opraveno |
| RV-34 | `window/section-proj.ts`, `window/section-cut.ts` | Okna se v řezu kreslí i za hloubkou pohledu, mimo délku čáry řezu a nad rozsahem výšky; u zalomeného řezu se hloubka bere jen od prvního úseku | hotovo s testy v místní větvi `revize-rv-kresba`, čeká na schválení uživatele (mění kresbu) |
| RV-35 | `section/projection.ts:63` | Dvě oddělené části prvku za rovinou (ramena desky do U) se spojí čarou přes mezeru | hotovo s testy v místní větvi `revize-rv-kresba`, čeká na schválení uživatele (mění kresbu) |
| RV-36 | `section/occlude.ts:57`, `section/nearer.ts:38` | Šikmá stěna zakryje okno a šrafu, které jsou před ní | hotovo s testy v místní větvi `revize-rv-kresba`, čeká na schválení uživatele (mění kresbu) |
| RV-37 | `section/items.ts`, `section/draw-fills.ts` | Okno ve vzdálené oblasti řezu není tence šedě jako jeho stěna | opraveno (zlaté snímky beze změny) |
| RV-38 | `section/edge-level.ts:55` | Úchopy typového okna v řezu vždy skončí chybou „Rozměr určuje typ“ | opraveno |
| RV-39 | `ifc/export.ts` | Vyloučený člen skupiny změnil v IFC i sousedy: delší napojená stěna a místnost bez objemu (0 místo 44,9 m³) | opraveno |
| RV-40 | `drafting/pick.ts` | Rámeček hledal navázanou kótu 2D na starém místě, když se kótovaná čára posunula | opraveno |
| RV-41 | `ifc/wall.ts`, `ifc/slab.ts` | Beton stropu uloženého ve stěně byl v IFC dvakrát: ve stropu i ve stěně (176 stěn v ukázkách, rozdíl přes 1 %) | opraveno |
| RV-42 | `commands/wall/scale.ts` | Změnit velikost stěny posunulo okno mimo jeho poměrné místo, když výchozí bod neležel na začátku stěny | opraveno |
| RV-43 | `opening/validate.ts` | Snížení desky, ke které je stěna připojená, zkrátilo stěnu pod horní hranu okna bez varování | opraveno |
| RV-44 | `commands/wall/split.ts` | Rozdělení stěny přesunulo křížení na špatnou část, stěny se pak překrývaly (objem dvakrát) | opraveno |
| RV-45 | `commands/wall/corner.ts` | „Do rohu“ ze zkřížených stěn nechalo vedle rohu i staré křížení | opraveno |
| RV-46 | `wall/merge-refs.ts` | „Smazat uzel“ přehodilo vrstvy druhé stěny kreslené opačně (izolace dovnitř) a zahodilo její požární odolnost | opraveno (sloučení se odmítne) |
| RV-47 | `window/plan-gaps.ts`, `opening/overlap-cuts.ts`, `window/cut-3d.ts` | Stěna s proměnnou tloušťkou: okno neprořízlo celou izolaci | opraveno |
| RV-48 | `division/divide.ts` | Mřížka na podlaze a stropu dělala špatný počet dílů v místnosti mimo počátek souřadnic | opraveno |
| RV-49 | `commands/wall/thickness.ts` | Stěna s proměnnou tloušťkou: změna referenční čáry ji posunula, příkaz Tloušťka hlásil hotovo a nic nezměnil | opraveno |
| RV-50 | `commands/opening/copy.ts`, `transform/shapers-other.ts` | Zrcadlené dveře zůstaly levé | opraveno |
| RV-51 | `ifc/window-enums.ts` | Pravé dveře měly v IFC stejné otevírání jako levé | opraveno |
| RV-52 | `window/tags.ts` | Kopie okna dostala označení, které už mělo střešní okno | opraveno |
| RV-53 | `commands/window/tags.ts` | Přečíslování podle polohy šlo u stěn kreslených zprava doleva pozpátku | opraveno |
| RV-54 | `window/sill.ts` | Parapety okna závisely na spodku stěny místo výšky nad podlahou | opraveno |
| RV-55 | `commands/wall/endpoint.ts` | Po zkrácení stěny zůstala příčka napojená na místo, kde stěna už není | opraveno |
| RV-56 | `commands/opening/edit.ts` | Okno šlo přepnout na niku: zmizelo z výpisu, výplň zůstala uložená | opraveno |
| RV-57 | `commands/wall/create.ts` | Nová stěna se napojila i na stěnu, které se nedotýká | opraveno |
| RV-58 | `commands/wall/connect.ts`, `commands/wall-props` | Nová stěna je přerušená stěnou, která se po zkřížení označí jako bouraná | opraveno |
| RV-59 | `roof-overhang/edges.ts` | Stupňovitý dům: nižší křídlo střechy ztratilo ve výkazu i 3D krokve, parozábranu a podhled | opraveno |
| RV-60 | `room/attic.ts` | Místnost pod dvěma překrytými střechami měla plochu dvakrát (72 místo 48 m²) | opraveno |
| RV-61 | `room/attic.ts` | Střecha nižšího přístavku pod podlahou místnosti zmenšila její plochu (36 místo 48 m²) | opraveno |
| RV-62 | `transform/shapers-other.ts` | Zrcadlená nebo otočená kopie místnosti ztratila obklad jednotlivých stěn | opraveno |
| RV-63 | `commands/material/edit.ts` | Šlo smazat materiál, který drží jen oplechování stěny nebo pás desky – zůstal odkaz na nic | opraveno |
| RV-64 | `slab-roof/solids.ts`, `ifc/slab-roof.ts` | Strop napojený na střechu: šachta se neodečetla ve výkazu ani v IFC (41,25 místo 37,25 m²) | opraveno |
| RV-65 | `roof-frame/trimmers.ts` | Pozednice procházela druhým vikýřem na téže fasádě | opraveno |
| RV-66 | `roof-frame/rafters.ts` | Krokev procházela druhým střešním oknem nad prvním | opraveno |
| RV-67 | `room/floor.ts`, `room/bounding.ts` | Dveře a výklenky u podlahy se poznaly podle spodku stěny: chyběla podlaha pod dveřmi, nebo přibyla o podlaží výš | opraveno |
| RV-68 | `commands/slab/shared.ts` | Nový obrys desky nechal šachtu i mimo desku, plocha vyšla menší | opraveno |
| RV-69 | `surface-pattern/faces.ts` | Plocha horního líce desky neodečetla otvor (16 místo 12 m²) | opraveno |
| RV-70 | `slab-opening/geometry.ts` | Otvor, který se desky jen dotýká zleva, program přijal | opraveno |
| RV-71 | `slab-roof/solids.ts:47` | Strop do L napojený na valbovou střechu do L má ve výkazu, 3D, řezu i IFC 19 místo asi 112 m² | opraveno: strop se dělí podle rovin střechy, výkaz, 3D, řez i IFC čtou stejná tělesa (`slab-roof/zones.ts`) |
| RV-72 | `roof/skeleton-wave.ts:58` | Střecha s odskokem a různými sklony: roviny se překryjí nebo nechají díru | opraveno |
| RV-73 | `roof/planes.ts:84`, `roof/corners.ts:29` | Stupňovitý dům s přesahem: okraj střechy u mezištítu jde šikmo | opraveno |
| RV-74 | `ifc/slab.ts` | Podkladní deska v IFC není oříznutá o základové pasy (29,2 místo 27,0 m³ v ukázce „zaklady“) | opraveno, i ve výkazu desek |
| RV-75 | `schedule/quantities.ts` | Okno v obloukové stěně ubralo ve výkazu obdélník místo výseče (15,9 místo 16,2 m³) | opraveno |
| RV-76 | `covering/slope-surfaces.ts` | Podhled pod dvěma překrytými střechami se ve výkazu počítal dvakrát (57 místo 48 m²) | opraveno |
| RV-77 | `covering/jambs.ts` | Ostění okna ve stěně s proměnnou tloušťkou bralo tloušťku ze začátku stěny (1,50 místo 0,86 m²) | opraveno |
| RV-78 | `opening/follow.ts` | Změna referenční čáry obloukové stěny posunula okno (o 88 mm) | opraveno |
| RV-79 | `covering/jambs.ts` | Nadpraží a parapet okna, do kterého je dotažená příčka, se počítaly v obou místnostech celé | opraveno |
| RV-80 | `commands/wall-type/*`, `commands/composition/type-layers.ts` | Skladba přijala druhou proměnnou vrstvu, která se pak chovala jako stálá | opraveno |
| RV-81 | `commands/covering/origin.ts` | Se spárami přes roh ohlásil posun počátku u 3 ze 4 stěn hotovo a nic neposunul | opraveno |
| RV-82 | `commands/covering/region.ts` | Plocha „ke stropu“ bez zadaného typu dostala typ spodní zóny místo zóny ve svém středu | opraveno |
| RV-83 | `room/draw.ts:149` | Barva místnosti překryje místnost uvnitř ní (WC uprostřed haly), když je menší místnost založená dřív | opraveno |
| RV-84 | `window/library.ts:26` | Plné posuvné dveře mají spáru 10 mm jako prosklené, otvíravé 0; ve výpisu vyjde jiný rám | opraveno |
| RV-85 | `roof-overhang/edges.ts` | RV-59 u zrcadlového domu: společná přední rovina ztratila 15 m² krokví, parozábrany a podhledu | opraveno |
| RV-86 | `commands/roof/storey.ts` | Změna podlaží střechy se zachovanou výškou: zmizely středové vaznice, dolní kleštiny vyskočily | opraveno |
| RV-87 | `commands/roof/storey.ts` | Tatáž změna posunula čelo vikýře ve fasádě a jeho střechu o rozdíl podlaží | opraveno |
| RV-88 | `roof-frame/generate.ts` | Zamčená krokev nebo pozednice dostala po vložení okna či vikýře druhé dřevo přes sebe, smazaná se vrátila | opraveno |
| RV-89 | `roof-frame/trimmers.ts` | Po smazání jednoho okna platil zámek krokve u jiného okna | opraveno (jen projekty uložené dřív: ručně zamčené krokve a výměny u otvorů je třeba jednou odemknout nebo smazat, jinak leží dvakrát) |
| RV-90 | `commands/beam/member-edit.ts` | Výška horních kleštin změnila jednu horní a jednu dolní fošnu | opraveno |
| RV-91 | `commands/beam/in-section.ts` | Kleština tažená v řezu vznikla o výšku podlaží jinde, když krokve patří jinému podlaží | opraveno |
| RV-92 | `beam/members.ts` | Ruční výměna, kleština a pásek spadly o výšku podlaží, když jsou jejich krokve na jiném podlaží | opraveno |
| RV-93 | `beam/place.ts` | Pozednice „k vnějšímu líci“ byla u domu do L ve vnitřním rohu u vnitřního líce | opraveno |
| RV-94 | `roof/join-ridge.ts` | Střešní okno za vikýřem na hřeben nemělo ve střeše ostění (0,332 místo 0,368 m³) | opraveno |
| RV-95 | `commands/slab/shared.ts` | Deska přijala obrys do osmičky, plocha a čistá plocha se pak lišily (6 a 10 m²) | opraveno |
| RV-96 | `commands/slab/edit.ts:43` | Střecha změněná na nosnou desku si nechá vpusti, výkaz je dál počítá | opraveno |
| RV-97 | `roof-frame/drawings.ts` | Řez „Příčná vazba“ neukázal okapy u přesahu nad 1,5 m | opraveno |
| RV-98 | `commands/beam/place.ts` | Sloupek se postavil na strop nad sebou a zmizel | opraveno |
| RV-99 | `beam/brace.ts`, `roof-frame/truss-braces.ts` | Pásek u obdélníkového sloupku se napojil v jiné výšce, než je zadaná | opraveno |
| RV-100 | `beam/follow.ts` | Změna zarovnání osy posunula pozednici na zdi a výměnu, i když mají stát | opraveno |
| RV-101 | `roof-frame/defaults.ts` | Krov si za krokve vybral ocelový U profil, když měl stejnou výšku | opraveno |
| RV-102 | `commands/beam/edit.ts` | Kopie pásku příkazem „Posunout trám“ zůstala navázaná na původní sloupek a zdegenerovala | opraveno |
| RV-103 | `dormer/wall-type.ts` | Typ stěny vikýře dostal značku, kterou už měl jiný typ | opraveno |

## Čeká na uživatele

- `sheet/compose.ts`, `sheet/title.ts`: číslo kresby na výkrese se počítá i přes výkazy, u kterých se žádné číslo nepíše, takže
  čísla kreseb mohou přeskočit. Návrh: číslovat jen kresby s titulkem. **Opraveno, test.**
- `commands/sheet/sheet.ts`: automatické číslo výkresu může vyjít stejně jako číslo, které má jiný výkres zadané ručně. Návrh:
  automatické číslování obsazené číslo přeskočí. **Opraveno, test.**
- `room-elevation/legend.ts`: vysvětlivka „výplň = úzký řez“ je pod výkresem obkladu, i když je zvýraznění úzkých řezů vypnuté.
  Návrh: psát ji jen se zapnutým zvýrazněním. **Opraveno, test.**
- Typ stěny s více výškovými pásy: výkaz, 3D, řez i IFC počítají jen s jedním pásem. Návrh: doplnit pásy všude najednou jako
  samostatnou funkci.
- RV-34, RV-35, RV-36: řezy a pohledy budou bez oken, která leží mimo jejich rozsah, bez čar přes mezery a se správným zakrýváním
  za šikmou stěnou. Opravy jsou hotové a vyzkoušené, ale mění výkresy 19 ukázek (v ukázce „řezy“ zmizí z řezů D, E, F a A1
  cizí okna), proto nejsou v programu, čekají v místní větvi `revize-rv-kresba`. Návrh: schválit a sloučit.
- RV-38: typové okno v řezu. Návrh: nabídnout jen úchop parapetu, který okno posune beze změny výšky (jako Revit). **Opraveno.**
- RV-58: když se jedna ze zkřížených stěn označí jako bouraná, nová stěna v tom místě zůstane přerušená. Návrh: nová stěna
  má vést bouranou bez přerušení; změní kresbu bouraných stěn. **Opraveno.**
- RV-72: dům s malým odskokem a různým sklonem obou částí. Návrh: v přechodu přidat svislý štítek, jak se to staví. **Opraveno.**
- RV-73: mezištít stupňovitého domu. Návrh: okraj střechy vést rovnoběžně se štítem v celé délce. **Opraveno.**
- RV-83: menší místnost uvnitř větší nemusí být vidět v barvě. Návrh: výplň větší místnosti vynechá místnosti uvnitř; změní
  barevné půdorysy s takovou místností. **Opraveno.**
- RV-84: výrobní rozměr plných posuvných dveří ve výpisu. Návrh: spára 0 jako u ostatních dveří s ocelovou zárubní. **Opraveno.**
- RV-96: plochá střecha změněná na nosnou desku. Návrh: vpusti a kačírkový pás se při změně smažou (krok Zpět je vrátí). **Opraveno.**

## Prošlé části

`sheet`, `pdf`, `dxf`, `drafting`, `symbol`, `outline2d`, `room-elevation`, `dimension`, `element-dims`, `label`, `schedule`,
`section`, `hidden-lines`, `view-3d-drawing`, `section-label`, `level-dim`, `packages/ifc`.
Stavební prvky: `wall*`, `junction`, `opening`, `window`, `roof-window`, `division`, `slab*`, `flat-roof`, `parapet`, `roof*`,
`dormer`, `beam`, `covering`, `room`, `surface-pattern`, `material` a jejich příkazy.

## Zbývá

- `material/library/*` jsou jen data knihovny, kontrolovala se namátkou.
- Druhé kolo (RV-19, 37, 71, 74): kontrola rozdílu našla čtyři místa (napojení jen na část rovin, strop přes okraj střechy, vyloučená
  podlaha ve výpisu povrchů, šachta v IFC), všechna opravená s testem.
- IFC zatím nezapisuje základové pasy (jen patky schodiště), štěrk desky v něm u pasů končí správně; doplnění pasů je věc základů.
- Závěrečná kontrola rozdílu našla šest míst v opravách (RV-41, 46, 66, 67, 89, 93); pět je opravených s testem. RV-67: panel dveří
  (`apps/web/src/ui/window-panel/sections-more.tsx:124`) nabízí podlahu v otvoru jen při uloženém parapetu 0, u stěny s patou
  pod podlahou ji neukáže – patří rozhraní, neopraveno.
