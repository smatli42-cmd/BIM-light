# 36 – Zobrazení: 3D pohledy, slunce, trasování, typy čar, primitiva kresby

Rozsah: `packages/core/src/view-3d/` (5), `commands/view-3d/` (4), `sun/` (3), `trace/` (4), `line-type/` (5),
`drawing/` (2) – 23 souborů. Cesty jsou od `packages/core/src/`.

Obecně: 3D pohled je záznam nastavení (styl, podlaží, ořezový kvádr, projekce, slunce) v modelu, samotná 3D
scéna vzniká v sandboxu. Poloha slunce se počítá z data, času a georeference projektu (převod S-JTSK na
zeměpisné souřadnice, letní čas) – jádro nepoužívá hodiny ani pásmo prohlížeče. Typy čar jsou knihovna dat se
vzorem v mm na papíře a přizpůsobením délce (základ 29, katalog typů čar). Trasování jen přebarví hotovou
kresbu jiného podlaží. Kresba je seznam čtyř primitiv (čára, výplň, šrafa, text) s perem a barvou – plátno
jádro nezná (základ 9).

## Nálezy

**36-1 | drawing/primitives.ts (`PrimitiveSource.role: string`) + apps/sandbox/src/render/renderer.ts:36, ui/window-editor/ElevationView.tsx:92, ui/type-editor/WindowTypes.tsx:68 | D | nízký | jisté**
Role primitiva („výplň“, „obrys“, „kresba 2D“, „šrafa“, „otvírání“…) je volný český text a zároveň se podle
něj rozhoduje v kódu (vykreslování, třídy v editoru oken) a v testech. Překlep nebo přejmenování role v jádru
překladač nepozná a chování se tiše změní. Návrh: výčet rolí jako typ (`type Role = 'výplň' | 'obrys' | …`
na jednom místě), aby špatný název byl chyba překladu.

**36-2 | commands/view-3d/view-3d.ts (`storeyIds`) + commands/project/storey-edit.ts | A | nízký | jisté**
3D pohled si pamatuje seznam zobrazených podlaží. Smazání podlaží seznam neuklidí (doplněk k 06-1); id
smazaného podlaží v něm zůstane. Návrh: při `storey.delete` id z 3D pohledů odebrat.

## Bez nálezů

`view-3d/types.ts`; `commands/view-3d/view-3d.ts` (poslední 3D pohled smazat nejde, kvádr se kontroluje),
`look.ts`, `display.ts`, `all.ts`; `sun/position.ts`, `sun/krovak.ts`; `trace/ref.ts`, `trace/look.ts`;
`line-type/library.ts`, `fit.ts`, `uses.ts`; `drawing/primitives.ts` (kromě 36-1). Oblouky se do kresby
rozkládají na lomenou čáru (zapsané rozhodnutí ve STAV, Chybělo).
