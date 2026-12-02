# 10 – Stěny: jádro (data, geometrie, šíření změn, kresba)

Rozsah: `packages/core/src/wall/` – 33 souborů (z toho 12 testů). Cesty jsou od `packages/core/src/`.

Pojmy: **geometrie stěny** = spočítané líce, vrstvy a obrys po oříznutí v napojeních. **Šíření změn**
(`propagateConnections`) = po pohybu stěny se podle uložených napojení natáhnou sousední stěny.

Obecně: data stěny jsou čistá (čára úsečka / oblouk, strana, referenční čára, vazba výšky), geometrie se
počítá a neukládá (základ 4). Kresba (`draw*.ts`, `cut-lines.ts`) nemá žádnou pevnou barvu, pero ani typ čáry –
vše bere z funkce grafiky (základ 11). Oblouk je ošetřený ve tvaru (`shape.ts`: nejvýš 350°, vnitřní poloměr).

## Nálezy

**10-1 | wall/queries.ts:42–47 | C | střední | jisté**
`connectionsOf(model, id)` pokaždé projde všechny vztahy modelu a dvakrát je profiltruje. Volá se z 30 míst,
často ve smyčce přes stěny a jejich konce (`isFreeEnd`, uzly napojení, šíření změn, kopie). Počítání geometrie
podlaží tak roste s druhou mocninou počtu stěn: 500 stěn ≈ miliony porovnání na jeden přepočet, 3 000 stěn už
stovky milionů. Návrh: index „stěna → její napojení“ uložený v mezipaměti podle záznamu `model.relations`
(stejně jako index skupin v `group/members.ts:49–57`); rozhraní funkce zůstane.

**10-2 | wall/auto-connect.ts:54–85 (+ wall/geometry.ts:96–102) | C | střední | jisté**
`connectionAt` (hledání, kam se má konec nové stěny napojit) si při každém volání spočítá geometrii všech stěn
podlaží (`allWallGeometry`) včetně napojení. Volá se pro každý konec každé nové stěny: při kreslení stěny
dvakrát na každý pohyb myši (náhled `wall.create` s `autoConnect`), při kopii 100 stěn dvěstěkrát.
`allWallGeometry` nemá mezipaměť (má ji jen přichytávání v sandboxu a `wallGeometryBands`).
Návrh: mezipaměť geometrie podlaží podle modelu (`WeakMap<Model, …>`), nebo v `connectionAt` nejdřív hrubý
výběr stěn podle vzdálenosti od bodu a geometrii počítat jen pro ně.

**10-3 | wall/queries.ts:9–24, wall/propagate.ts:33–37, wall/layers.ts (bandAt) | A | nízký | jisté**
Chybějící stěna, typ stěny nebo typ bez pásu vyhazují obyčejnou výjimku (`throw new Error`), ne odmítnutí
příkazu. V čistém modelu nenastanou; nastanou u souboru s visícím odkazem (napojení na neexistující stěnu,
stěna s neexistujícím typem), který kontrola při načtení nepozná (02-1). Pak spadne každý posun sousední stěny
nebo kresba podlaží. Návrh: při načtení souboru visící odkazy opravit nebo odmítnout (jedna funkce „kontrola
celistvosti modelu“, použitelná i v testech po každém příkazu).

## Bez nálezů

`types.ts`, `layers.ts` (průřez, referenční čára, pásy), `geometry.ts`, `geometry-bands.ts` (mezipaměť podle
modelu), `taper.ts`, `outline.ts`, `shape.ts`, `propagate.ts` (pevné stěny se nehýbou, konec, který sjede
z hostitele, napojení zruší), `auto-connect.ts` (bourané a nové stěny se nenapojují), `edges.ts`, `offset.ts`,
`cut.ts`, `draw.ts`, `draw-extras.ts`, `draw-hatch.ts`, `cut-lines.ts`. Složitost dělení hran
(`subEdges`, `neighbours`) posoudím v části 37 (geometrie).
