# 19 – Střechy: jádro

Rozsah: `packages/core/src/roof/` – 33 souborů (z toho 6 testů). Protože na ně navazují, četl jsem zároveň
příkazy `commands/roof/edit.ts`, `outline.ts`, `type.ts`, `shared.ts` (zbytek příkazů je v části 20).
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data (`types.ts`), výpočet rovin (`planes.ts`), napojení střech (`join*.ts`) a příkazy
řádek po řádku; kostru střechy (`skeleton*.ts`), tělesa (`solids.ts`), řez (`section.ts`), otvory (`holes.ts`,
`hole-rims.ts`) a kresbu jsem prošel na stavbu, mezipaměti, výjimky a pevné hodnoty grafiky. Správnost kostry
(rovnoměrné svahy, polovalba) hlídá 52 testů střech a navazujících složek.

Obecně: střecha je obrys + vlastnosti hran (sklon, štít, polovalba, přesah) + výška referenční čáry; roviny
se počítají (základ 4). Hrany se při každém zápisu kontrolují (sklon 1–85°, přesah 0–3 m, aspoň jedna hrana
se sklonem). Kresba nemá pevné barvy, pera ani typy čar.

## Nálezy

**19-1 | roof/planes.ts:100–140 (`roofGeometry`) | C | střední | jisté**
Geometrie střechy (kostra, roviny, hřebeny) nemá mezipaměť a počítá se znovu při každém volání. Volá se
ze 42 míst – pro každou stěnu připojenou ke střeše, každý strop napojený na střechu, krov, vikýře, řezy, 3D,
kartu prvku – takže při jednom překreslení domu se tatáž střecha spočítá mnohokrát. (Jen spodní líc pro
stěny má mezipaměť, `wall-roof/underside.ts:52`.) Návrh: mezipaměť podle identity střechy a úrovně jejího
podlaží (střecha je neměnný objekt, takže stačí `WeakMap<Roof, …>` + kontrola úrovně).

**19-2 | commands/roof/edit.ts:136–147 (`roof.move` s `copy`) a transform/shapers-build.ts:104–115 | A | nízký | podezření**
Kopie střechy přebírá `generator` (střecha vikýře vytvořená generátorem) i `joinRoof` (napojení na hlavní
střechu). Kopie střechy vikýře tak tvrdí, že patří témuž vikýři se stejným klíčem – stejný vzorec jako 07-1.
Co s duplicitním klíčem udělá přepočet vikýře, jsem testem neověřoval. Návrh: u kopie `generator` odebrat
a `joinRoof` ponechat jen tehdy, když se kopíruje i cílová střecha.

**19-3 | commands/roof/outline.ts:16–21 (`withOutline`) | A | nízký | podezření**
Na roviny a hrany střechy se odjinud odkazuje pořadovým číslem: napojení střechy vikýře (`joinRoof.plane`,
`edge`), strop napojený na střechu (`slab.roofJoin.planes`), vikýř (rovina hlavní střechy). Úprava obrysu
(`roof.setOutline` s jiným počtem bodů, nebo obrys zadaný po směru hodin – ten se otočí i s hranami) čísla
hran změní, ale odkazy se nepřepočítají a začnou mířit na jiné roviny. Návrh: při změně počtu nebo pořadí
hran odkazy přemapovat, nebo napojení zrušit s hláškou.

**19-4 | roof/queries.ts:36–37 (`roofTypeUsage`) + commands/roof/type.ts (`roofType.delete`) | A | nízký | jisté**
Stejně jako u typů stěn (11-1): použití typu střechy se počítá jen podle střech, ale typ vikýře na typ střechy
také odkazuje (`roofTypeId`). Typ střechy použitý jen typem vikýře jde smazat a typ vikýře pak míří na
neexistující typ. Návrh: započítat typy vikýřů.

## Bez nálezů

`types.ts`, `presets.ts`, `library.ts`, `project.ts`, `queries.ts` (kromě 19-4), `planes.ts` (kromě 19-1),
`plane3.ts`, `faces.ts`, `lines.ts`, `edge-lines.ts`, `corners.ts`, `halfhip.ts`, `triangulate.ts`,
`from-walls.ts`, `join.ts`, `join-cut.ts`, `join-ridge.ts` (neplatné napojení – smazaná střecha – vrátí
`null` a střecha se nakreslí bez zlomu), `holes.ts`, `hole-rims.ts`, `projection.ts`, `pick.ts`, `draw.ts`,
`section.ts`, `solids.ts`, `skeleton.ts`, `skeleton-wave.ts`. Smazání střechy odpojí stěny připojené vrškem
i spodkem (`wall-roof/attach.ts:161–169`).
