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

## Čeká na uživatele

- `sheet/compose.ts`, `sheet/title.ts`: číslo kresby na výkrese se počítá i přes výkazy, u kterých se žádné číslo nepíše, takže
  čísla kreseb mohou přeskočit. Návrh: číslovat jen kresby s titulkem.
- `commands/sheet/sheet.ts`: automatické číslo výkresu může vyjít stejně jako číslo, které má jiný výkres zadané ručně. Návrh:
  automatické číslování obsazené číslo přeskočí.
- `room-elevation/legend.ts`: vysvětlivka „výplň = úzký řez“ je pod výkresem obkladu, i když je zvýraznění úzkých řezů vypnuté.
  Návrh: psát ji jen se zapnutým zvýrazněním.
- Typ stěny s více výškovými pásy: výkaz, 3D, řez i IFC počítají jen s jedním pásem. Návrh: doplnit pásy všude najednou jako
  samostatnou funkci.

## Prošlé části

`sheet`, `pdf`, `dxf`, `drafting`, `symbol`, `outline2d`, `room-elevation`, `dimension`, `element-dims`.

## Zbývá
