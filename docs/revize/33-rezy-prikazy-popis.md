# 33 – Příkazy řezů, popis skladby v řezu

Rozsah: `packages/core/src/commands/section/` (6), `composition-tag/` (13), `commands/composition-tag/` (1) –
20 souborů (z toho 4 testy, 2 migrace jsou v části 03). Cesty jsou od `packages/core/src/`.

Obecně: řez se zakládá a mění přes společnou kontrolu (`checkSection`: délka čáry, hloubka, značka), smazání
stylu řezu přenese jeho hodnoty do řezů, které ho používaly (nic se neztratí). Popis skladby je anotace řezu
s odkazem na prvek; text vrstev se vždy čte z typu prvku (základ 4), neukládá se.

Širší nálezy z jiných částí: dvě cesty mazání řezu s různou kaskádou (06-2), přepočet automatických pohledů
po každém příkazu (31-2), pevný typ čáry v kresbě popisu skladby (30-1).

## Nálezy

**33-1 | commands/section/section.ts (`section.move`) | A | nízký | jisté**
`section.move` posune body čáry řezu bez kontroly `checkSection` a bez ohledu na anotace řezu. Výškové kóty,
kóty a 2D kresba řezu jsou uložené v souřadnicích výkresu řezu (vzdálenost po čáře řezu), takže po posunu
čáry ve směru její délky zůstanou na stejném místě výkresu, ale model pod nimi se posune – detail nakreslený
2D čarami přestane sedět na konstrukci. Kóty navázané na prvky se přepočítají, volná 2D kresba ne.
Návrh: při posunu čáry po její délce posunout o stejnou hodnotu i 2D kresbu řezu (nebo ji ukládat v souřadnicích
modelu v rovině řezu).

## Bez nálezů

`commands/section/section.ts` (kromě 33-1), `shape.ts`, `preset.ts`, `elevation.ts`, `auto.ts`, `all.ts`;
`composition-tag/types.ts`, `content.ts`, `cross.ts`, `roof.ts`, `leader.ts`, `draw.ts`;
`commands/composition-tag/composition-tag.ts`. Popis skladby smazaného prvku zanikne s ním
(`rules/delete.ts:54–63`).
