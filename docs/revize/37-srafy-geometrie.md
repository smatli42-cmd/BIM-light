# 37 – Šrafy a společná geometrie

Rozsah: `packages/core/src/hatch/` (22 souborů včetně knihovny šraf) a `geometry/` (9 souborů) – 31 souborů.
K tomu dělení hran `junction/edges.ts`, které bylo odložené z části 10. Cesty jsou od `packages/core/src/`.

Jak jsem část četl: `geometry/` celé (vektory, čára úsečka / oblouk, průsečíky přímek a kružnic, nejbližší bod)
a `junction/edges.ts` řádek po řádku; u šraf data (`types.ts`, `schema.ts`, `registry.ts`, `project.ts`,
`scale.ts`) celé, kresbu vlnovky a motivů (`band.ts`, `motif.ts`) na stavbu.

Obecně: oblouk je uložený vyboulením (bulge = tan čtvrtiny středového úhlu) a všechny operace – délka, tečna,
bod na čáře, odsazení, konec, otočení, zrcadlení, měřítko, průsečíky – mají větev pro úsečku i oblouk
(základ 23). Nulový vektor se normuje na nulu, ne na `NaN`; oblouk s nulovým vyboulením se bere jako úsečka.
Šrafa je položka knihovny (jen tvar, mm na papíře), materiál ji odkazuje a projekt drží kopie použitých šraf
(základ 34); knihovna se při načtení kontroluje schématem. Dělení hran pro kresbu řezaných vrstev používá
prostorovou mřížku, takže neroste s druhou mocninou počtu hran (odpověď na otázku z části 10).

## Nálezy

**37-1 | geometry/path.ts:67–77 (`offsetPath` u oblouku) | A | nízký | jisté**
Odsazení oblouku o víc, než je jeho poloměr směrem ke středu, dá záporný poloměr: body se přes střed
překlopí a oblouk se stejným vyboulením vede opačně. Funkce to nehlásí. U stěn tomu brání kontrola tvaru
(`wall/shape.ts` – vnitřní poloměr aspoň 10 mm), ostatní volající (odsazení trasy zábradlí, 2D kresba, líce
pro kóty) takovou pojistku nemají. Návrh: v `offsetPath` vrátit `null` / vyhodit odmítnutí, když poloměr
vyjde ≤ 0, a volající ať to ošetří.

**37-2 | hatch/registry.ts:65 | A | nízký | jisté**
Neplatná knihovna šraf vyhodí výjimku při načtení modulu, tedy při startu celé aplikace (dřív, než se zapne
bezpečný režim nebo hranice chyb). Dnes je knihovna pevná data hlídaná testem, takže to nenastane; až budou
šrafy uživatelské (základ 34: „přidání šrafy nevyžaduje změnu kódu“), jedna vadná šrafa by znemožnila start.
Návrh: vadnou šrafu přeskočit a zalogovat, ne zastavit načtení.

## Bez nálezů

`geometry/vec.ts`, `path.ts` (kromě 37-1), `carrier.ts`, `nearest.ts`, `split.ts`, `arc-build.ts`, `arc-grid.ts`;
`hatch/types.ts`, `schema.ts`, `registry.ts` (kromě 37-2), `project.ts`, `scale.ts`, `band.ts`, `motif.ts`
a soubory knihovny; `junction/edges.ts`.
