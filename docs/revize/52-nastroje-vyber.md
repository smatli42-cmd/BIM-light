# 52 – Sandbox: nástroj Výběr a jeho režimy

Rozsah: `apps/sandbox/src/interaction/tools/select/` – 30 souborů. Cesty jsou od této složky.

Jak jsem část četl: nástroj Výběr, rámeček, tažení stěny, společný základ „klik nebo tažení“ a tabulku
operací obrysů (deska, otvor, střecha, schodiště, zábradlí) řádek po řádku; ostatní režimy tažení na to, jaký
příkaz a kdy volají.

Obecně: všechny režimy tažení drží stejný vzor – během tažení jen náhled z jádra (`editor.preview`), při
puštění právě jeden příkaz, Esc nic nezapíše. Žádný režim nesahá do modelu jinak než příkazem a žádný
neskládá výsledek z více příkazů (jedno tažení = jeden krok Zpět). Nabídky pravého tlačítka volají příkazy
registru.

## Nálezy

**52-1 | drag-modes.ts:46–60 (`BoxMode.up`) | A | nízký | jisté**
Přidání k výběru rámečkem se Shiftem zruší už vybraná schodiště a zábradlí: výběr se nastavuje jedenácti
pozičními parametry a dva poslední druhy (schodiště, zábradlí – 12. a 13. parametr) se nepředají, takže se
vynulují. Rámeček bez Shiftu navíc nevybere střechy, schodiště, zábradlí, řezy ani výškové kóty (07-4).
Návrh: viz 50-5 – výběr nastavovat a slučovat objektem po druzích; test „Shift+rámeček nic neubere“.

**52-2 | slab-modes.ts:31–88, select-tool.ts, drag-modes.ts (`selection.set(...)`) | B | střední | jisté**
Vzorec 04-3 je tady nejvíc vidět: vybrat jedno schodiště znamená zavolat
`selection.set([], [], [], [], [], [], [], [], [], [], [], [id])`. V této složce je takových volání s řadou
prázdných polí přes dvacet; každý nový druh prvku (elektro, vikýř, popiska) přidá další pozici a chyba
v počtu závorek se projeví až za běhu jako 52-1.
Návrh: `selection.only('stairs', [id])` / `selection.setKinds({ stairs: [id] })` a starou podobu zrušit.

**52-3 | select-tool.ts (`move`) | C | nízký | jisté**
Při každém pohybu myši bez stisknutého tlačítka se pod kurzorem hledá dvakrát: jednou všichni kandidáti pro
Tab (`allUnder`) a pak znovu šest samostatných hledání po druzích pro zvýraznění (otvor, střecha, trám, stěna,
2D čára, plošné prvky).
Návrh: zvýraznění vzít z prvního kandidáta seznamu `allUnder` (jedno pořadí priorit na jednom místě).

**52-4 | beam-modes.ts:71, draft-modes.ts:104 a 150, plan-level-modes.ts:74, room-modes.ts:94, section-modes.ts:103, tile-origin-mode.ts:89, window-tag-mode.ts:67, opening-modes.ts:76 | C | střední | jisté**
Stejné jako 51-1: tyto režimy počítají náhled celým příkazem při každém překreslení (ostatní režimy jednou
při pohybu myši, což je správně). Řešení společné s 51-1.

## Bez nálezů

`annotation-press.ts`, `beam-modes.ts`, `click-or-drag.ts`, `curve-mode.ts`, `dim-drag.ts`,
`dim-text-mode.ts`, `dormer-modes.ts`, `draft-modes.ts`, `menus.ts`, `node-mode.ts`, `opening-modes.ts`,
`outline-vertex-mode.ts`, `pet.ts`, `plan-level-modes.ts`, `plan-under.ts`, `railing-ops.ts`, `roof-edge.ts`,
`roof-modes.ts`, `room-leader-mode.ts`, `room-modes.ts`, `section-modes.ts`, `taper-mode.ts`, `temp-menu.ts`,
`tile-origin-mode.ts`, `under.ts`, `wall-modes.ts`, `window-tag-mode.ts` (vše kromě 52-2 a 52-4).
Chování Ctrl+Z během tažení je nález 50-2.
