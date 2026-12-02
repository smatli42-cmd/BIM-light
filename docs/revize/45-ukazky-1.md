# 45 – Ukázky, 1. část

Rozsah: `packages/core/src/samples/`, soubory `build.ts` až `samples.test.ts` – 32 souborů (z toho 17 testů).
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: stavbu ukázky (`build.ts`, `types.ts`, `index.ts`), test všech ukázek a recept domu
(`house.ts`) řádek po řádku, ostatní části domu a testy na stavbu. Navíc jsem dočasným testem (smazaným, do
repa nešel) postavil všech 91 ukázek, vykreslil všechny jejich půdorysy a řezy a změřil čas.

Obecně: ukázka je recept – posloupnost příkazů z registru nad prázdným projektem (základ 6), ne uložený
soubor. Odmítnutý příkaz je chyba receptu, takže ukázka nemůže potichu zastarat. Recepty nesahají do modelu
jinak než příkazem; z jádra berou jen čtení (vyhledání id podle názvu). Data jsou vymyšlená.

## Nálezy

**45-1 | samples/samples.test.ts:12–16 | D | střední | jisté**
Test všech ukázek ověří jen to, že se postaví a mají aspoň jeden prvek. Nevykreslí je – a právě vykreslení
jedné ukázky padá (nález 47-1). Zkouška: vykreslit všechny půdorysy (127) trvá 1,2 s, všechny řezy a pohledy
(433, většinou čtyři automatické pohledy na ukázku) 10 s.
Návrh: v testu každou ukázku i vykreslit (všechny půdorysy; z řezů aspoň ruční řezy a jeden pohled), případně
jako samostatný pomalejší test.

**45-2 | samples/build.ts:20–50, samples/house.ts | C | střední | jisté**
Změřeno: ukázkový dům (126 prvků, 13 otvorů, 181 příkazů) se staví 1,8 s, tedy průměrně 10 ms na příkaz;
nejdražší jsou `roofFrame.drawings` (280 ms jednou), `opening.setFill` (27 ms na příkaz) a `covering.assign`.
Je to dobré měřítko ceny jednoho příkazu na malém domě: stejnou cestou (včetně celého řetězu následných
úprav) běží i náhled při tažení myší (01-7), takže plynulost bude s velikostí projektu klesat.
Návrh: zavést z tohoto měření hlídaný test výkonu („dům se postaví do X ms“) a podle něj řešit 01-7, 01-8.

**45-3 | samples/scenes.ts:130, scenes-3d.ts:44 a 58, scenes-rezy-desky.ts:24, scenes-ui.ts:20 | C | nízký | jisté**
Pět scén je celý ukázkový dům s jiným popisem; test všech ukázek tak dům staví šestkrát (asi 11 z 12,5 s běhu
testu).
Návrh: scéna může nést jen odkaz „otevři dům“ (klíč jiné ukázky) místo vlastního receptu.

**45-4 | samples/house.ts:221–228 a další recepty | D | nízký | jisté**
Recepty některé kroky potichu přeskočí, když nenajdou, co čekají (`if (!project) return`, `if (roofId)…`) –
takové místo má 14 souborů receptů. Po přejmenování stylu „Projekt“ nebo místnosti by ukázka funkci prostě neměla
a test stavby by to nepoznal (některé kroky mají vlastní test, např. `nastaveni-kot-sample.test.ts`).
Návrh: místo tichého návratu chyba receptu (jako u `c.type(název)`).

**45-5 | samples/house*.ts | D | nízký | jisté**
Pokyn v `CLAUDE.md` „nové funkce doplň i do ukázkového projektu“: dům dnes nemá samostatné zábradlí (jen
zábradlí schodiště přes `stair.create`), ručně zadané kóty v řezu (`sectionDim.*`), otvor v desce zadaný ručně
(`slabOpening.*`) ani 3D pohled (`view3d.*`). Všechny mají vlastní scénu, v domě chybí.
Bez návrhu – k rozhodnutí, jestli je doplnit.

## Bez nálezů

`build.ts`, `types.ts`, `index.ts`, `electro-sample.ts`, `house-dormer.ts`, `house-drafts.ts`,
`house-electro.ts`, `house-roof.ts`, `house-sections.ts`, `house-stair.ts`, `house-tags.ts`,
`house-wall-shape.ts`, `house-windows.ts`, `krov-frame.ts` a testy ukázek této části. Kontrola stěn hlásí
varování v 9 scénách (`kota-cislo` 8, `desky-kresleni` 4, `z10-kontrola` 3 – ta záměrně, ostatní volné konce
stěn ve scénách bez uzavřené místnosti); dům je bez varování a hlídá to test.
