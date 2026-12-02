# 51 – Sandbox: nástroje kreslení (kořen složky)

Rozsah: `apps/sandbox/src/interaction/tools/` (kořen) – 31 souborů. Cesty jsou od
`apps/sandbox/src/interaction/tools/`.

Jak jsem část četl: nástroj Stěna, řetěz stěn, Deska / Střecha / Otvor v desce, Otvor, Místnost a seznam
nástrojů řádek po řádku; ostatní nástroje na to, jak volají příkazy a náhledy a co si drží mezi kliky.

Obecně: nástroje jsou tenké – každá dokončená akce je právě jeden příkaz z registru (`s.run`), žádný nástroj
neskládá výsledek z více příkazů, takže jeden klik = jeden krok Zpět. Logika (napojení, přichycení, výpočet
schodiště) je v jádře, nástroj jen sbírá body a čísla z trackeru. Náhled se bere z jádra (`editor.preview`
téhož příkazu), ne vlastní kresbou – co je vidět v náhledu, to příkaz udělá.

## Nálezy

**51-1 | opening-tool.ts:55, room-tool.ts:25, window-tool.ts:79, slab-tool.ts:227, slab-walls-tool.ts:34, wall-outline-tool.ts:83, whole-wall-pick.ts:81, beam-tool.ts:119 | C | střední | jisté**
Osm nástrojů počítá náhled při každém překreslení znovu: celý příkaz včetně řetězu následných úprav (01-7;
na ukázkovém domě průměrně 10 ms na příkaz, 45-2) a výsledkem je pokaždé nový objekt modelu, takže všechny
mezipaměti jádra vázané na model (11-2, 12-1, 26-1) se pro náhled počítají od nuly. Tři nástroje (Schodiště,
Zábradlí, Vikýř) už náhled drží v mezipaměti podle parametrů.
Návrh: společná pomůcka „náhled podle klíče“ pro všechny nástroje; klíč = parametry + verze modelu (dnes
u tří nástrojů jen parametry, takže po Ctrl+Z ukazují do pohybu myši náhled ze starého modelu).

**51-2 | interaction/tools/ (celá složka včetně `select`, `commands`, `draft`) | D | střední | jisté**
Nástroje nemají žádný jednotkový test (0 testů v 77 souborech); ověřují je jen testy v prohlížeči. Stavová
logika nástrojů – řetěz stěn a krok zpět, uzavření obrysu, přednost napsaného čísla před přichycením,
co zůstane po odmítnutém příkazu – se tak testuje pomalu a jen v hlavních cestách; chyby typu 50-2 a 50-3
by jednotkový test nástroje s falešným sezením chytil snadno.
Návrh: nástroje jsou třídy bez DOM (dostanou sezení a body), jdou testovat ve Vitestu – začít řetězem stěn.

**51-3 | wall-tool.ts (`back`, `addPath`), wall-chain.ts | A | střední | jisté**
Viz 50-2 a 50-3 (Ctrl+Z během řetězu, Backspace přes obecné Undo) – kód je v této části, nález je zapsaný
u kláves.

## Bez nálezů

`angle-tool.ts`, `arc-helpers.ts`, `arc-wall-tool.ts`, `beam-place-tool.ts`, `beam-tool.ts`,
`composition-tag-tool.ts`, `dimension-tool.ts`, `dormer-tool.ts`, `index.ts`, `join-tool.ts`,
`level-dim-tool.ts`, `opening-tool.ts`, `pick-line-tool.ts`, `railing-tool.ts`, `roof-building-tool.ts`,
`room-tool.ts`, `section-tool.ts`, `slab-room-tool.ts`, `slab-tool-parts.ts`, `slab-tool.ts`,
`slab-walls-tool.ts`, `stair-tool.ts`, `taper-helpers.ts`, `wall-links.ts`, `wall-method.ts`,
`wall-outline-tool.ts`, `wall-segment.ts`, `whole-wall-pick.ts`, `window-tool.ts` (vše kromě 51-1).
