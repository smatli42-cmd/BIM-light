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

### Příčka nakreslená dřív než stěna – 2026-12-27 (fronta DS2-4)

- Nová stěna napojí v T i volné konce stávajících stěn, které na ní leží (`freeEndsOn` v `wall/auto-connect.ts`,
  `withFreeEnds` v `commands/wall/create.ts`). Platí pro nástroje Stěna, Oblouková stěna a Vybrat čáru, pro
  `wall.create` s `autoConnect` nebo `autoCross`, řetěz, obdélník, kopie i vložení. Formát dat beze změny.
- **Testy:** `wall/auto-connect-existing.test.ts`, `ai/scenario-walls.test.ts`, web
  `interaction/tools/wall-tool-join.test.ts`.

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
   (projekce) bere obrys spodního pásu (rozdíl jen uvnitř rohu). Výkaz objemů a IFC jdou od 2026-12-29 po výškových
   pásech stejně jako 3D.
6. **Výška napojené stěny** pro pásy = nejvyšší bod jejího vršku; u štítu, o který končí pozednice, spodní líc
   pozednice (`crownAtGable`). Stěna pod pozednicí proto končí v celém rohu na spodním líci pozednice, stejně
   jako celá nosná vrstva zdi (uživatel 1. 1. 2027; dřív šla vedle pozednice až k šikmině, DP-16).
7. **Konec pozednice** se hledá u stěn napříč (odchylka nad 15°), jen přímých, na stejném podlaží; konec musí
   ležet v tloušťce stěny (pozednice do rohu). Zarážka koruny se za konec o štít prodlouží o 2 × tloušťku štítu.
8. Přesah pozednice do štítu: v okně průvodce krovu (Vaznice) a parametr `overhang` u `beam.onWall`; v info boxu
   trámu zatím ne.
9. **Odpojený konec** (`wall.disconnect`) si model nepamatuje, je to volný konec: na další novou stěnu, která
   na něm leží, se napojí (stejně se chová konec nové stěny). Trvale oddělený konec = Bez napojení, ten vztah
   má a nepřepojí se.
10. **Stěny na témže podlaží, které se výškově nepotkávají** (vršek jedné pod spodkem druhé, i jen dotyk), se
    samy nenapojí v rohu, v T ani křížem – platí i pro konce nové stěny (dřív se napojily). Ručně zadané
    napojení (`connections`, `wall.connect`) to neomezuje.
11. **Oblouk:** souběh s hostitelem se měří v místě dotyku, ne na konci oblouku (příčka kolmo na vrchol
    půlkruhu se dřív nenapojila v žádném pořadí).
12. Dosedá-li nová stěna svým koncem na stěnu, jejíž volný konec zároveň leží na nové stěně, zůstane jen první
    napojení (jedna dvojice stěn v jednom místě = jeden vztah).
13. Jen nově kreslené a vkládané stěny; posun stávající stěny na volný konec příčky nic nenapojí (jako dosud).
14. **Půdorys: stěna, která v rovině řezu není, řezanou stěnu nevyřízne** (fronta R2812-5, upřesňuje bod 5): štít
    nad okapovou zdí nebo stěna nad nadezdívkou jde v půdorysu celá, stejně jako v řezu a 3D. Výška napojené
    stěny podle bodu 6. Obrys stěny pod řezem se uvnitř proříznutých stěn nekreslí. Stěny, které jsou v rovině
    řezu obě, se kreslí jako dosud.
15. **Díly v jedné přímce** (nález ze skutečného projektu 2026-12-31): pokračuje-li nižší stěna ve směru vyšší (rozdělená
    stěna, zalomení do 45°), končí vyšší i nad její korunou kolmo v uzlu; při zalomení o kousek dál, aby dokryla vnější
    roh (tloušťka × tg půlky odchylky). Dřív šla na „vzdálený líc“, tedy podél celého druhého dílu. Jako Revit: rozdělená
    stěna končí v místě dělení.
16. **Nad nižší napojenou stěnou stojí jiná** (zeď vikýře, zeď patra; týž nález): konec tam dojde jen k jejímu bližšímu
    líci, i když s ní napojený není. Rozhoduje osa stěny – zeď, která ji v tloušťce nižší stěny nekříží (nebo je s ní
    souběžná do 15°), ji nezastaví. Vrstvy se do sebe neprolínají a vyšší zeď zůstane celá; kdo chce napojení po vrstvách,
    přepojí stěnu na ni. Platí stejně pro řez, 3D, půdorys, výkaz a IFC. Testy `wall/geometry-bands-ends.test.ts`,
    `packages/ifc/src/wall-ends.test.ts`.

## Otevřené

- Styl u stěn v přímce a v T (Ardit nabízí i tam) – jen když o to uživatel požádá.
- **Mezera 41 mm mezi příčkou a čelem vikýře** pod korunou nízké zdi, kde je nadezdívka pod vikýřem přerušená: příčka tam nedojde
  k čelu. Je to starší chování, nad nízkou zdí už příčka končí správně (bod 16). Neopravuje se (koordinátor 31. 12. 2026).
- Přesah pozednice v info boxu trámu (dnes okno krovu a příkaz).
