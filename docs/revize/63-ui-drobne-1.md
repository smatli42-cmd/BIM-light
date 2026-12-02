# 63 – Sandbox: rozhraní, drobné složky 1

Rozsah: `apps/sandbox/src/ui/beam-schema/` (5), `bottom/` (11), `content/` (8), `dimension-settings/` (3),
`dormer/` (2), `find/` (3) – 32 souborů, z toho 1 test. Cesty jsou od `apps/sandbox/src/ui/`.

Jak jsem část četl: rychlé akce vrstev a nabídky spodní lišty, panel Obsah (podlaží, řezy, výkazy, skupiny)
a převod formuláře hledání na kritéria řádek po řádku; schéma trámu, nastavení kót a vikýř na volané příkazy.

Obecně: i tady každá akce = jeden příkaz registru (přepnutí vrstev celého pohledu jde jedním příkazem
`view.setLayerStates`, ne po vrstvách). Hledání jen sestaví kritéria a zeptá se jádra dotazem.

## Nálezy

**63-1 | bottom/layer-actions.ts:17–25 (`selectedLayers`) | B | nízký | jisté**
„Skrýt vrstvy označených“ a „Skrýt ostatní vrstvy“ znají jen stěny, otvory a kóty. S vybranou deskou,
střechou, trámem nebo schodištěm odpoví „Nejdřív vyber prvky.“, přestože prvky vybrané jsou. Ruční výčet
druhů (04-3).
Návrh: vrstvu brát z kategorie každého vybraného prvku obecně (`layerForCategory` podle `category`).

**63-2 | bottom/layer-actions.ts:47–52 (`lastIsLayerChange`) | B | nízký | jisté**
Položka „Zpět změnu vrstev“ pozná změnu vrstev podle českého popisku posledního kroku historie
(`'Vrstvy v pohledu'`, `'Vrstva v pohledu'`, `'Kombinace vrstev'`). Po přejmenování popisku příkazu v jádře
položka potichu přestane fungovat. Stejný vzorec jako 54-3 a 58-3 (chování závislé na textu).
Návrh: historie editoru ať nese i název příkazu (`view.setLayerStates`), porovnávat ten.

## Bez nálezů

`beam-schema/*`, `bottom/BarMenu.tsx`, `MoreMenu.tsx`, `PensDialog.tsx`, `groups.tsx` (přímé Zpět je nález
60-2), `look.tsx`, `overflow.ts` a test, `phase.tsx`, `trace.tsx`, `windows.tsx`; `content/*` (mazání
podlaží spoléhá na kontrolu jádra – nález 06-1); `dimension-settings/*`; `dormer/*`; `find/*`.
