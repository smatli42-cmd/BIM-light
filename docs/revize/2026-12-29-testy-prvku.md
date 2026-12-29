# Testy prvků: co opravdu hlídají (2026-12-29)

Zadání: najít testy, které projdou, i když je výpočet špatně, u oken, dveří, ostění, povrchů místností, desek, střech,
vikýřů, krovu, schodiště, zábradlí a u příkazů a fází. U kontrol modelu ověřit, že se na špatném modelu ozvou a v ukázkách mlčí.

Postup: do výpočtu se vloží jedna schválná chyba (plus místo minus, „a“ místo „nebo“, opačné porovnání), pustí se testy
oblasti a zjistí se, jestli některý spadne. Co prošlo, se zkusilo znovu s širší sadou testů a se zlatými snímky.

## Výsledek

| Oblast | Vložených chyb | Testy je hned poznaly | Neprošlo sítem |
| --- | --- | --- | --- |
| otvory | 30 | 19 | 11 |
| ostění | 30 | 19 | 11 |
| povrchy | 40 | 30 | 10 |
| okna a dveře | 36 | 19 | 17 |
| místnosti | 30 | 19 | 11 |
| desky | 30 | 26 | 4 |
| střechy | 29 | 19 | 10 |
| krov (i kleštiny) | 20 | 10 | 10 |
| vikýře | 20 | 14 | 6 |
| kontroly modelu | 38 | 24 | 14 |
| kolize | 24 | 13 | 11 |
| schodiště | 60 | 44 | 16 |
| zábradlí | 35 | 20 | 15 |
| příkazy | 70 | 49 | 21 |
| **celkem** | **492** | **325 (66 %)** | **167** |

U dvou dalších vložených chyb (kontroly) běh vypršel, nejsou započtené. Kde by nezachycená chyba uživateli změnila
výsledek, přibyl test a zpětně se ověřilo, že ji pozná. Nejslabší místo byla poloha: testy stavěly prvky u počátku
souřadnic, kde záměna plus a minus nic neudělá. Proto přibyl test, který tentýž dům se střechou, vikýři, oknem
a krovem posune, otočí a dá o podlaží výš, a chce stejný výsledek.

Schodiště mají stejný test: všechny ukázky se posunou, otočí a zrcadlí i s domem a stupně, podesty, podchodná výška
i zábradlí musí vyjít stejně. Příkazy se navíc zkoušejí náhodně: v pěti ukázkách program dostane po 90 náhodných
příkazech s náhodnými parametry. Odmítnutý příkaz nesmí nic změnit, provedený musí jít nakreslit, uložit, načíst
a vrátit krokem Zpět. Tento test zůstává v sadě, jednorázově proběhlo asi 9 000 dalších úspěšných změn a smazání
každého ze 6 644 prvků ukázek. Žádný odkaz na smazaný prvek nezůstal.

Kontrola celistvosti se ozve na 52 vymyšlených špatných záznamech a kontrola modelu v ukázkách mlčí. Výjimky jsou
vyjmenované v `packages/core/src/testing/known-findings.ts`.

## Skutečné chyby, které se přitom našly (opravené)

| Chyba | Jak se projevila | Týká se vydání 2 |
| --- | --- | --- |
| Posun víc stěn najednou | Stojící stěna mezi dvěma posunutými se natáhla jen na jednom konci, druhý roh se roztrhl; záleželo na pořadí výběru | ano |
| Vrstva střechy vedle vikýře | Kus vrstvy byl zkroucený: v řezu bílá díra v izolaci, ve 3D šikmá plocha, menší kubatura | ano |
| Rovnoběžné ostění v obloukové stěně | V půdorysu chyběly dva kusy omítky | ano |
| Kontrola stěn | Planě hlásila dilataci, zakázané napojení, náhradu bouraného úseku a vikýř ve zdi | ano |
| Podchodná výška | Další stupeň vlastního tvaru bral program jako překážku nad hlavou | ano |
| Výškové kóty řezu | U velkého domu (asi od 2 700 zařízených prvků) by řez spadl | ano |
| Fáze: schodiště | Nové schodiště omezovala bouraná deska a vyřízlo do ní otvor; bourané vyřízlo otvor do nové desky; nové pokračovalo v číslování bouraného | ano |
| Fáze: zábradlí | Hloubka se měřila k desce druhé fáze, zábradlí mohlo vyjít nízké | ano |
| Fáze: střecha | Střešní okno, vikýř a horní konec stěny se chytly bourané střechy místo nové; kontrola hlásila odvodnění a atiku bourané ploché střechy | ano |
| Fáze: osvětlení | Místnost počítala i okna druhé fáze | ano |
| Spojení dvou stěn | Třetí stěna v uzlu zůstala „napojená“ na opačný konec, třeba o 4 m vedle | ano |
| Prvek dvakrát ve výběru (hlavně AI) | Kopie vznikla dvakrát přes sebe | ano |
| Oblouk stěny přes stovky kilometrů | Překlep v míře zastavil program; oblouk nad 1 km se teď odmítne | ano |
| Kolize schodiště se stěnou | V hlášce „stupně 1–NaN“ (nález zkušební stavby 8) | ano |

Posun stěn je ověřený u všech dvojic a trojic stěn dvoupodlažního domu a asi na 4 000 náhodných posunech a otočeních v 10 půdorysech, vždy i krokem Zpět: žádný roh se
neroztrhl, žádné napojení nezmizelo a pořadí výběru nic nemění. Kde stará verze držela, je výsledek shodný. Opravená
je jedna společná funkce, takže platí pro tažení, šipky, napsanou míru, přepsání kóty, otočení i zrcadlení.

## Fáze

Pravidlo je teď všude stejné: nové a bourané se nepotká, stávající se potká s obojím. Zapsané je v „Rozhodl Code“
v `STAV-schodiste-rozhodnuti.md`. Základy a podhledy fáze oddělují správně už dřív. Výkazy a výměry podle fází
kontroluje jiná session, tady se neměnily. Zlaté snímky se opravami nezměnily.

## Co zůstalo

- **Schodiště a zábradlí bez testu, vidět jen v kresbě:** čára hrany stupně `stair/plan-structure.ts:73`, místo řezu
  u kosých stupňů `stair/plan-winders.ts:63`, sloupek kousek mimo svůj stupeň `railing/stair-posts.ts:128`.
- **Rovnoměrné rozdělení kót** (`dimension/equalize.ts:63`): test nezkouší řadu, kde mezi kótami leží tloušťka stěny.
  Oblast kót má jiná session, neměnilo se.
- **Příkazy bez testu:** rohový ořez u stěn napojených dvakrát (`wall/trim-corner.ts:57`), směr osy trámu při
  prodloužení ke střeše (`beam/join.ts:25`), velikost dílu okna (`window/grid.ts:126`), převod propojené skupiny na
  sestavu (`group/to-assembly.ts:28`).
- **Velká kruhová pole:** 80 kopií tří stěn kolem jednoho středu (244 stěn přes sebe) trvá 3–7 s, 150 kopií přes minutu.

- **Nechytí žádný test, ale nevadí:** pojistky pro nízkou střechu (`roof-frame/trusses.ts`, `truss-lying.ts`), kde
  tvar vyjde stejně, druhá hláška o nízkém čele vikýře (vždy ji předběhne první), podmínky, které jen šetří čas
  (`follow.ts` u krovu a vikýřů) a tolerance v `roof/overlap-*.ts` a `flat-roof/solid.ts`.
- **Bez testu, chyba by byla vidět jen v kresbě:** směr šipky odkazu u vodorovného odkazu (`room/draw-leader.ts:27`),
  obrys v `window/cut.ts:129`, `window/cut-3d.ts:64` a kóta v `window/schedule-picture.ts:78`, krajní úsek podlahy
  `room/floor.ts:79`.
- **Nepoužívaný kód:** `openingsAreaIn` v `slab-opening/geometry.ts` nikdo nevolá, může se smazat.
- **Nedostatky ukázek** (kontrola má pravdu, ukázky se neměnily): rodinný dům má jednu vpusť bez přepadu, vpusť blízko
  atiky a skříň S1 v obloukové příčce; v `editor-typu-skladby` končí vnitřní stěny 480 mm před obvodovou; víc ukázek
  má skříně kreslené k referenční čáře stěny místo k líci a dřez nebo desku zasahující do skříňky.
- **Rychlost:** některé řezy modelu s asi 600 prvky trvají 4–17 s. Posun každé druhé stěny ze 400 trvá asi 8 ms (dřív 6 ms),
  posun jedné stěny, souvislé poloviny i celého domu stejně jako dřív.
