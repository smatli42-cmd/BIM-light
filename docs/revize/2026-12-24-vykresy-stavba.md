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
| RV-19 | `schedule/compute.ts:133` | Vyloučený člen skupiny změní ve výkazu i sousedy: délky napojených stěn (3,15 místo 3,30), plochu místnosti (0 místo 12 m²) a pozice trámů. Oprava: řádky počítat z celého modelu a vyloučené jen vynechat | neopraveno, soubor mění náhled `zaklady-typy` |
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
| RV-34 | `window/section-proj.ts`, `window/section-cut.ts` | Okna se v řezu kreslí i za hloubkou pohledu, mimo délku čáry řezu a nad rozsahem výšky; u zalomeného řezu se hloubka bere jen od prvního úseku | čeká na uživatele |
| RV-35 | `section/projection.ts:63` | Dvě oddělené části prvku za rovinou (ramena desky do U) se spojí čarou přes mezeru | čeká na uživatele |
| RV-36 | `section/occlude.ts:57`, `section/nearer.ts:38` | Šikmá stěna zakryje okno a šrafu, které jsou před ní | čeká na uživatele |
| RV-37 | `section/items.ts`, `section/draw-fills.ts` | Okno ve vzdálené oblasti řezu není tence šedě jako jeho stěna | neopraveno, soubory mění náhled `nz5` |
| RV-38 | `section/edge-level.ts:55` | Úchopy typového okna v řezu vždy skončí chybou „Rozměr určuje typ“ | čeká na uživatele |
| RV-39 | `ifc/export.ts` | Vyloučený člen skupiny změnil v IFC i sousedy: delší napojená stěna a místnost bez objemu (0 místo 44,9 m³) | opraveno |
| RV-40 | `drafting/pick.ts` | Rámeček hledal navázanou kótu 2D na starém místě, když se kótovaná čára posunula | opraveno |

## Čeká na uživatele

- `sheet/compose.ts`, `sheet/title.ts`: číslo kresby na výkrese se počítá i přes výkazy, u kterých se žádné číslo nepíše, takže
  čísla kreseb mohou přeskočit. Návrh: číslovat jen kresby s titulkem.
- `commands/sheet/sheet.ts`: automatické číslo výkresu může vyjít stejně jako číslo, které má jiný výkres zadané ručně. Návrh:
  automatické číslování obsazené číslo přeskočí.
- `room-elevation/legend.ts`: vysvětlivka „výplň = úzký řez“ je pod výkresem obkladu, i když je zvýraznění úzkých řezů vypnuté.
  Návrh: psát ji jen se zapnutým zvýrazněním.
- Typ stěny s více výškovými pásy: výkaz, 3D, řez i IFC počítají jen s jedním pásem. Návrh: doplnit pásy všude najednou jako
  samostatnou funkci.
- RV-34, RV-35, RV-36: řezy a pohledy budou bez oken, která leží mimo jejich rozsah, bez čar přes mezery a se správným zakrýváním
  za šikmou stěnou. Opravy jsou hotové a vyzkoušené, ale mění výkresy 19 ukázek (v ukázce „řezy“ zmizí z řezů D, E, F a A1
  cizí okna), proto nejsou v programu. Návrh: schválit a sloučit.
- RV-38: typové okno v řezu. Návrh: nabídnout jen úchop parapetu, který okno posune beze změny výšky (jako Revit).

## Prošlé části

`sheet`, `pdf`, `dxf`, `drafting`, `symbol`, `outline2d`, `room-elevation`, `dimension`, `element-dims`, `label`, `schedule`,
`section`, `hidden-lines`, `view-3d-drawing`, `section-label`, `level-dim`, `packages/ifc`.

## Zbývá

Stavební prvky: `wall*`, `junction`, `opening`, `window`, `roof*`, `dormer`, `beam`, `covering`, `division`, `room`,
`surface-pattern`, `material`, `parapet`, zbytek `slab*` a `flat-roof`.
