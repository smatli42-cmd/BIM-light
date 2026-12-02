# 12 – Napojení stěn (řešení rohů, T, křížů a vrstev)

Rozsah: `packages/core/src/junction/` – 33 souborů (z toho 8 testů, 3 migrace jsou v části 03).
Cesty jsou od `packages/core/src/`.

Pojmy: **uzel** = místo, kde se stýkají konce stěn (roh, T, kříž, více stěn). **Mezipaměť** = uložený výsledek
výpočtu, který se použije znovu, dokud se nezmění vstupy.

Jak jsem část četl: celou řídicí část (uzly z uložených vztahů, sestavení vrstev stěny, mezipaměti, řez stěna ×
deska, styl rohu) řádek po řádku; samotné geometrické řešiče (`corner.ts`, `tee.ts`, `multi.ts`, `frame.ts`,
`travel.ts`, `band.ts`, `circle-cut.ts`, `half-plane.ts`, `trim.ts`, `free-end.ts`, `chain.ts`, `curve.ts`)
jsem prošel na stavbu, ošetření oblouků a krajních případů, ne na správnost každého průsečíku – tu hlídá
56 testů ve složce (30 míst s oblouky).

Obecně: napojení se čte výhradně z uložených vztahů (základ 24), nikdy ze shody souřadnic. Oblouk má vlastní
větev všude (kružnice jako hranice, řez kružnicí), lichoběžníková stěna sklon lící. Výsledky uzlů i stěn mají
mezipaměť s kontrolou vstupů podle identity objektů, takže se při změně jedné stěny přepočítá jen její okolí.

## Nálezy

**12-1 | junction/slab-wall.ts:109–128 | C | střední | podezření**
`slabWallCuts` spočítá řezy pro každou dvojici stěna × deska celého modelu a výsledek drží podle objektu
`Model`. Každý příkaz i každý náhled při tažení vytvoří nový model, takže se vše počítá znovu (viz 11-2).
U dvojic, které se výškově míjejí, je návrat rychlý, ale i ten potřebuje výšku stěny a desky; u dvojic, které
se potkají, se počítá geometrie stěny a průnik mnohoúhelníků. Návrh: klíčovat po dvojicích podle identity
stěny, desky a jejich typů (stejně jako mezipaměť uzlů v `solve.ts`), aby se přepočítaly jen změněné dvojice.

**12-2 | junction/wall.ts:147–180, solve.ts:22–34, absent.ts:47–57 | C | nízký | jisté**
Tři mezipaměti napojení jsou globální proměnné modulu (společné pro všechny editory: projekt, cvičný projekt,
galerie, náhled priorit) a drží odkazy na staré stěny, typy a materiály, dokud záznam někdo nepřepíše. Záznamy
smazaných stěn se neuklízejí; po 20 000 záznamech se celá mezipaměť smaže naráz a příští kresba počítá všechno
znovu (jednorázové zadrhnutí). Návrh: mezipaměť držet u editoru / modelu, nebo při zaplnění zahazovat po
částech (nejstarší), ne vše.

**12-3 | junction/solve.ts:82–91 (+ commands/wall/join.ts – `hasCross`) | A | nízký | jisté**
Kříž dvou stěn se řeší jen v prvním průsečíku (`pathIntersections(...)[0]`) a mezi dvěma stěnami smí být jen
jeden vztah kříže. Oblouková stěna, která protíná rovnou stěnu dvakrát, se spojí jen v jednom místě; ve druhém
se vrstvy jen překryjí. Návrh: řešit všechny průsečíky jedné dvojice (jeden vztah, více míst).

## Bez nálezů

`nodes.ts` (uzly a skupiny konců z uložených vztahů, vztah na neexistující stěnu se přeskočí), `wall.ts`
(sestavení vrstev, otvory jako mezery), `outline.ts` (stěna z obrysu podle priority materiálu), `absent.ts`,
`solve.ts` (kromě 12-3), `join-style.ts`, `corner-style.ts`, `types.ts`, `edges.ts` a geometrické řešiče
v rozsahu popsaném výše. Hledání napojení jedné stěny opakovaně prochází všechny vztahy – to je nález 10-1.
