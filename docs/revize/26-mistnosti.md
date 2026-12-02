# 26 – Místnosti

Rozsah: `packages/core/src/room/` (28 souborů) a `commands/room/` (5 souborů), z toho 9 testů a 3 migrace
(část 03). Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data, výpočet obrysu (`geometry.ts`, `arrangement.ts`, `bounding.ts`), dotazy a příkazy
řádek po řádku; podkroví (`attic.ts`), podlahu (`floor.ts`), razítko a odkazovou čáru (`stamp.ts`, `leader*.ts`,
`draw*.ts`) na stavbu a pevné hodnoty grafiky.

Obecně: místnost je bod uvnitř + číslo + název; obrys se počítá ze stěn (základ 4), ne z uložených souřadnic.
Stavy „neuzavřená“, „bod ve stěně“ a „druhá místnost v téže ploše“ se rozlišují a nic nespadne, když stěny
chybí. Výška místnosti má stejnou vazbu na podlaží jako stěna (základ 12).

## Nálezy

**26-1 | room/arrangement.ts:42–65 (`splitAll`), :66–88 (`boundaryEdges`) + room/geometry.ts:58–69 | C | střední | jisté**
Obrysy místností podlaží se hledají tak, že se každá hrana obrysu každé stěny porovná s každou jinou hranou
a pro každý vzniklý úsek se dvakrát testuje, zda leží ve stěně (bod proti všem stěnám). Roste to s druhou
mocninou počtu stěn podlaží. Výsledek se drží podle objektu `Model`, takže se počítá znovu po každém příkazu
i při každém náhledu tažení – a volá ho i navázaný přepočet desek vázaných na místnost (`slab/link.ts`),
tedy i při tažení stěny, která s místností nesouvisí. Pravděpodobně nejdražší výpočet při tažení stěn
(k ověření měřením na ukázce `dum`).
Návrh: mezipaměť klíčovat stěnami podlaží (identita prvků a typů), ne celým modelem; v `splitAll` třídit
úsečky podle souřadnice (procházení „zametáním“) místo porovnání každé s každou.

**26-2 | room/queries.ts:40–41 (`roomInfo`) | C | střední | jisté**
`roomInfo` pro jednu místnost spočítá geometrii všech místností podlaží (kvůli stavu „druhá místnost v téže
ploše“) a vrátí jednu. Volá se v cyklech přes místnosti (povrchy `covering/surfaces.ts:48`, výběr povrchu,
karta prvku), takže práce roste s druhou mocninou počtu místností.
Návrh: `allRoomGeometry` držet v mezipaměti podle podlaží (stejný klíč jako 26-1) a `roomInfo` z ní jen číst.

**26-3 | transform/movers-hosted.ts:125–138 a shapers-other.ts:103–116 (kopie místnosti) proti covering/types.ts (`wallOverrides`) | A | nízký | jisté**
Kopie místnosti přebírá přiřazení povrchů včetně výjimek pro jednotlivé stěny, které jsou klíčované id stěny
původní místnosti. Kopie tak nese výjimky pro cizí stěny (u svých stěn je nemá), i když se stěny kopírují
spolu s ní a mapa id originál → kopie je k dispozici. Návrh: klíče výjimek přemapovat přes mapu kopie,
nepřemapovatelné zahodit.

**26-4 | room/draw-leader.ts:25 | B | nízký | jisté**
Odkazová čára popisky má typ čáry zapsaný pevně (`lineType: 'solid'`) – stejný nález jako 22-1.

## Bez nálezů

`types.ts`, `category.ts`, `bounding.ts`, `vertex-pool.ts`, `geometry.ts` (kromě 26-1), `attic.ts`, `floor.ts`,
`stamp.ts`, `leader.ts`, `leader-view.ts`, `pick.ts`, `draw.ts`, `draw-view.ts`; `commands/room/room.ts`
(bod ve stěně se odmítne), `update.ts`, `category.ts`, `leader.ts`, `all.ts`.
