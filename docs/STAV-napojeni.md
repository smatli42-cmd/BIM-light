# BIM-light – stav: napojení stěn v rohu

Aktualizuje Claude Code. Souhrn je v `docs/STAV.md`; pravidlo v `docs/katalog-kresleni-sten-kotovani.md` část 8.

## Hotovo

### Styl napojení v rohu, napojení jen ve společné výšce, pozednice u štítu – 2026-11-29 (hlášení uživatele; scéna `?ukazka=napojeni-sten`)

- **Data:** vztah napojení (`WallConnection`) má `joinStyle` (`miter` / `butt`) a `throughWallId`; chybí =
  Automaticky; Bez napojení = dosavadní `noJoin`. Migrace 49 → 50 (data beze změny, generátor krovu dostane
  `wallplateOverhang: 0`).
- **Jádro:** `junction/corner-style.ts` – styl jen upraví priority v rohu L (Pokos: nosné vrstvy obou stěn stejná
  priorita; Na tupo: nosná vrstva průběžné stěny přednost, ale dojede jen na vnější líc nosné vrstvy druhé stěny;
  při shodě ostatních priorit vyhraje průběžná). `junction/join-style.ts` – volby konce (`endJoinInfo`).
- **Výškové pásy** (`wall/geometry-bands.ts`, `junction/absent.ts`): hranice = spodky a koruny napojených stěn;
  v pásu, kde druhá stěna není, se uzel počítá bez ní – osamělý konec jde celou tloušťkou na vzdálený líc druhé
  stěny. Čte řez (`section/cut.ts`, kousky jedné vrstvy se slijí – `section/cut-bands.ts`) a 3D (`view3d/solids.ts`).
- **Pozednice:** `wall-roof/plate-ends.ts` – konec trámu o vnitřní líc vyšší stěny napříč (vršek v místě bez
  zarážek o trámy, jinak by se zastavila sama o sebe), přesah `overhang`. Používá `beam.onWall` (parametr
  `overhang`, uložen ve vazbě) i generátor krovu (`wallplateOverhang` v okně průvodce, záložka Vaznice).
  `beam-stops.ts`: zarážka pozednice, která končí o štít, zastaví korunu okapové zdi až do rohu; trám napříč, který
  ve stěně jen končí (přesah do štítu), stěnu neprořízne (leží v kapse).
- **Příkaz** `wall.setJoinStyle` {wallId, end, style: auto | miter | butt | through | none}; **dotaz**
  `wall.joinStyles`; `wall.list` vrací u napojení `joinStyle`.
- **Sandbox:** info box stěny › Napojení (Začátek / Konec), značka napojení v rohu vybrané stěny (kolečko s „T“ –
  příčka ve směru průběžné stěny; klik přepne Průběžně ↔ Na tupo).
- **Testy:** `junction/corner-style.test.ts` (každý styl, Na tupo se zateplením, přepnutí, Bez napojení, Undo, T,
  oblouk), `wall/geometry-bands.test.ts` (štít nad nižší zdí, řez), `wall-roof/plate-ends.test.ts`,
  `samples/join-style-sample.test.ts`, AI `ai/scenario-join-styles.test.ts`, e2e `napojeni-sten.spec.ts`.
- Ukázkový dům: jeden roh 2.NP Průběžně (`samples/house-roof.ts`).

## Rozhodl Code (k potvrzení)

1. **Názvy voleb jako Ardit:** Na tupo = tato stěna dosedá (druhá průběžná), Průběžně = tato průběžná. V datech
   jeden styl `butt` + `throughWallId` (styl patří rohu, ne konci – druhá stěna ukazuje opačnou volbu).
2. **Pokos / Na tupo jen v rohu L dvou stěn.** T a uzel tří stěn mají jen Automaticky / Bez napojení (Revit
   u T styl nenabízí; průběžná je hostitel).
3. **Na tupo: nosná vrstva průběžné stěny končí na vnějším líci nosné vrstvy druhé stěny** („vnější líc“ ze
   zadání = líc zdiva, ne líc zateplení – jinak by zateplení nebylo souvislé). Automaticky se nemění (při různé
   prioritě jader projede vyšší jádro i zateplením, jako dosud).
4. **Klik na značku** přepíná jen průběžnou stěnu (z Automaticky / Pokos / Bez napojení na Průběžně, pak
   Průběžně ↔ Na tupo); ostatní volby v info boxu.
5. **Půdorys kreslí napojení spodního pásu** (tam se stěny potkávají), výškové pásy jen v řezu a 3D. Pohled
   (projekce) bere obrys spodního pásu (rozdíl jen uvnitř rohu). Výkaz objemů zatím po spodním pásu.
6. **Výška napojené stěny** pro pásy = nejvyšší bod jejího vršku; u štítu, o který končí pozednice, spodní líc
   pozednice (`crownAtGable`). Stěna pod pozednicí proto končí v celém rohu na spodním líci pozednice, i když
   vedle pozednice jde až k šikmině (DP-16).
7. **Konec pozednice** se hledá u stěn napříč (odchylka nad 15°), jen přímých, na stejném podlaží; konec musí
   ležet v tloušťce stěny (pozednice do rohu). Zarážka koruny se za konec o štít prodlouží o 2 × tloušťku štítu.
8. Přesah pozednice do štítu: v okně průvodce krovu (Vaznice) a parametr `overhang` u `beam.onWall`; v info boxu
   trámu zatím ne.

## Otevřené

- Styl u stěn v přímce a v T (Ardit nabízí i tam) – jen když o to uživatel požádá.
- Výkaz objemů stěn a IFC po výškových pásech (dnes spodní pás).
- Přesah pozednice v info boxu trámu (dnes okno krovu a příkaz).
