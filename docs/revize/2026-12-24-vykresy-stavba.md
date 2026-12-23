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

## Čeká na uživatele

- `sheet/compose.ts`, `sheet/title.ts`: číslo kresby na výkrese se počítá i přes výkazy, u kterých se žádné číslo nepíše, takže
  čísla kreseb mohou přeskočit. Návrh: číslovat jen kresby s titulkem.
- `commands/sheet/sheet.ts`: automatické číslo výkresu může vyjít stejně jako číslo, které má jiný výkres zadané ručně. Návrh:
  automatické číslování obsazené číslo přeskočí.
- `room-elevation/legend.ts`: vysvětlivka „výplň = úzký řez“ je pod výkresem obkladu, i když je zvýraznění úzkých řezů vypnuté.
  Návrh: psát ji jen se zapnutým zvýrazněním.

## Prošlé části

`sheet`, `pdf`, `dxf`, `drafting`, `symbol`, `outline2d`, `room-elevation`, `dimension`, `element-dims`.

## Zbývá
