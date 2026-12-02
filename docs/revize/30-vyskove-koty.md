# 30 – Výškové kóty (v řezu a v půdorysu)

Rozsah: `packages/core/src/level-dim/` (23 souborů) a `commands/level-dim/` (5 souborů), z toho 7 testů
a 5 migrací (část 03). Cesty jsou od `packages/core/src/`.

Obecně: výšková kóta je anotace řezu (nebo podlaží) s odkazem na úroveň – podlaží, horní / spodní hranu prvku,
hranici vrstvy skladby, parapet / nadpraží otvoru, bod 2D kresby nebo ručně zadaný terén; hodnota se vždy
počítá z modelu. Chybějící prvek vrátí „nic“ (kóta se nenakreslí), žádná výjimka. Založení a změna kóty
ověří, že úroveň existuje a že vrstva je skupina anotací. Text ±0,000 a přepočet na Bpv jdou přes georeferenci
projektu (základ 17).

## Nálezy

**30-1 | level-dim/arrow.ts:60, symbol.ts:49, terrain.ts:80 (+ section-dim/draw.ts:86, section/mark.ts, section/levels.ts, composition-tag/draw.ts, dimension/draw.ts, tag/draw.ts, room/draw-leader.ts, beam/draw.ts, beam/section-tags.ts) | B | nízký | jisté**
Typ čáry anotací je zapsaný pevně (`lineType: 'solid'`) na 14 místech ve 13 souborech jádra. Pero a barvu
tyto kresby berou z funkce grafiky, typ čáry ne – přepis typu čáry ve stylu nebo pravidle se tedy u značek,
kót a popisek neprojeví (základ 11: generátor nevolí čáru sám). Rozšiřuje nálezy 22-1 a 26-4.
Návrh: jedna položka `LINE_USE.annotation` (katalog typů čar už tabulku použití má) a všude ji použít,
nebo brát `g.lineType`; hlídat to stejným testem jako pevné barvy.

**30-2 | commands/level-dim/level-dim.ts (`anyLevelDimOf`), session/selection.ts (`levelDims`) | D | nízký | jisté**
Pod jedním názvem „výšková kóta“ (`levelDimIds`, výběr `levelDims`) se skrývají čtyři různé záznamy: výškové
kóty řezu, výškové kóty půdorysu, délkové kóty v řezu a popisy skladby. Funkce pak hledají id ve čtyřech
záznamech za sebou (`anyLevelDimOf`, `group/members.ts:46`, `selection.prune`). Čtenáři kódu i AI to mate
a přidání páté anotace řezu znamená opravit všechna tato místa.
Návrh: pojmenovat společný druh „anotace řezu“ a jednu funkci „najdi anotaci podle id“.

## Bez nálezů

`types.ts`, `value.ts`, `targets.ts`, `targets-layers.ts`, `layers.ts`, `opening.ts`, `plan.ts`, `terrain.ts`,
`arrow.ts`, `symbol.ts`, `draw.ts` (kromě 30-1); `commands/level-dim/level-dim.ts`, `plan.ts`, `openings.ts`,
`style.ts`, `terrain-style.ts`. Zamčenou kótu nejde posunout ani přepsat (význam zámku viz 28-3).
