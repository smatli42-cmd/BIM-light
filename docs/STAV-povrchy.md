# Stav – povrchy místností: typy úprav, vazba a natočení, ostění, kazetový podhled; výkres obkladu; úpravy v pohledu

Starší kroky povrchů (zóny, přiřazení, spárořez v půdorysu, výkazy) jsou v `docs/STAV-archiv-2.md`, spáry ve 3D
v `docs/STAV-3d.md`. Zadání: `docs/rozhodnuti-prvky-stavby.md` sekce 9.

**Editor typů v novém okně** (úpravy, povrchy, materiály, popisky; schváleno uživatelem
23. 12. 2026, zapnuto natrvalo): stav a „Rozhodl Code“ v `docs/editor-typu-povrchy.md`.

## Orientační půdorys a volné výřezy (fronta PR1210-1, PR1210-2; 2026-12-10; náhled `obklad-vyrezy`, scéna `?ukazka=obklad-vyrezy`)

Akceptační list:

1. Výkres obkladu místnosti s krátkou příčkou (náčrt uživatele, 1.02): vlevo od pohledů orientační půdorys –
   jen stěny jednotnou šedou výplní bez šrafy, písmena A–H u líců (obě strany i čelo příčky), uprostřed razítko
   (číslo, název, plocha).
2. Písmeno u líce v půdorysu = písmeno v nadpisu „Pohled X“ téže stěny (jeden zdroj `panel.mark`).
3. Výkres jedné stěny má půdorys celé místnosti se všemi písmeny.
4. Výplň stěn je vlastní výchozí grafika (patro 1, funkce grafiky); styl nebo pravidlo 2D kresby ji přepíše.
5. Pohled na stěnu (tah za nadpis nebo kóty), podlaha, strop, legenda i půdorys jsou samostatné výřezy: tah
   přesune jen jeden, ostatní stojí (základ 25); poloha se uloží, Ctrl+Z ji vrátí.
6. Po posunu pohledu sedí úchyty počátku spárořezu, výběr zón a dělení dál na své stěně.
7. „Rozmístit znovu automaticky“ vrátí výchozí rozmístění jedním krokem; bez ručních posunů je nedostupné.
8. AI: `roomElevation.viewports`, `roomElevation.moveViewport {key, by}`, `roomElevation.resetLayout` – stejný
   výsledek jako myš.

Rozhodl Code (k potvrzení): (1) půdorys je v poloviční velikosti pohledů (1:25 → 1:50), vlevo od pohledu A,
horní hranou s pohledy; stěny oříznuté o tloušťku nejtlustší stěny za obrysem místnosti. (2) Půdorys je 2D kresba
pohledu (kategorie 2D kresba), styl stěn (šrafa materiálu) na něj nepůsobí. (3) Ukládá se posun výřezu od
automatické polohy (ne absolutní poloha): když se stěna prodlouží, výřezy se neposunou přes sebe.
(4) Pohled na stěnu se táhne za nadpis a kóty (okraj kolem pohledu); klik do pohledu dál vybírá zóny a díly.
(5) Funkce není za přepínačem: mění formát dat (`SCHEMA_VERSION` 87) i výchozí vzhled výkresu, proto náhled.

## Ovládání výkresu obkladu VO1 / VO2 (2026-12-08; scéna `?ukazka=ovladani-vykresu-obkladu`)

Návrh `docs/navrh-ovladani-vykresu-obkladu.md` (schválen 2026-12-08 s úpravou: levý info box místnosti zůstává
se všemi vlastnostmi, ovládání spárořezů a maleb je v okně). Hotovo:

- VO1: svislá lišta nástrojů vlevo v okně (Výběr, Dělit, Plocha, Počátek, Štětec, zámek), štítek aktivního
  nástroje nahoře; Výběr výchozí, po akci zpět Výběr, zámek L nástroj podrží, Esc vždy Výběr, štětec do Esc
  (`session/elevation-tools.ts`); klávesy V / X / R / O / B / L jen v tabulce `ELEVATION_TOOL_KEYS`.
- Výběr dělicí čáry klikem (i hned po Dělit): zvýraznění, dočasné kóty k okrajům plochy, Delete ji smaže
  (`covering.removeDivider`), tah ji dál posune. Jádro: `elevationDividerById`; `covering.moveDivider` jen
  s `from` nechá čáru na místě (d od druhého okraje, `rebindDistance`).
- VO2: panel výběru vpravo v okně – sekce jako data (`PROP_SECTIONS`): dělicí čára (poloha, vazba, Smazat),
  díl, zóna, stěna (vlastní zóny), spárořez stěny (počátek), štětec, bez výběru zóny místnosti. Levý info box:
  zóny místnosti, podlaha, strop, spárořez místnosti, součty; u vybrané stěny jen odkaz do okna.
- Testy: nástroje, výběr čáry, změna vazby, AI scénář, e2e Rozhodl Code 8; scéna, nápověda (spárořez ›
  Ovládání okna výkresu obkladu).

Rozhodl Code (VO): (1) Dělit se zámkem: klik na čáru dál dělí (zamčený nástroj je výslovná volba; ve Výběru
čáru vybere). (2) Panel výběru má pevnou šířku 26 rem a ukáže se jen v aktivním okně. (3) Lišta Úpravy dole
zůstala jen pro rozsah (Místnost / Stěna) a Přichytit.

Otevřené: výběr hranice zóny a křížku počátku do panelu, klikatelná dočasná kóta, sbalení a posuvná hrana
panelu (fronta R1208-8); zařizovací předměty, popisky a kóty v okně (návrh 3.4) až na pokyn.

## VO4 výběr pohledů ve výkresu obkladu (2026-12-14; hotovo, schváleno uživatelem 2026-12-14; `?ukazka=vyber-pohledu`)

Klik na nadpis pohledu / legendu / půdorys vybere výřez s nabídkou Odebrat z výkresu (i Delete), záhlaví
Skryté pohledy (N) vrátí jednotlivě / všechny; `RoomElevation.hidden`, `roomElevation.update › hidden`,
`roomElevation.list › hidden`; info box › + Nový výkres obkladu (název „(2)“). Testy `room-elevation/hidden.test.ts`,
`ui/room-elevation/viewport-hide.test.ts`, AI scénář `scenario-tile-drawing`.

Rozhodl Code (VO4, potvrzeno uživatelem 2026-12-14): (1) skrytý pohled zmizí i z orientačního půdorysu (Revit: smazaný pohled
zmizí ze značky), písmena ostatních se nemění. (2) Odebrat jde i legendu a půdorys. (3) Poslední pohled odebrat
nejde (výkres bez pohledu = smazat výkres). (4) Skryté se zahodí při přesměrování výkresu na jinou stěnu.
(5) Nový výkres založený bez názvu dostane při shodě „(2)“, „(3)“… (platí i pro AI).

## Výkres obkladu na společné službě kreslení (RK4, 2026-12-27; scéna `?ukazka=deleni-steny`)

Doplnění podle schváleného `standard-rucni-kresleni.md`, bez přepínače a beze změny formátu dat.

| Úkon | Dosud | Nově |
|---|---|---|
| Klik na čáru, díl, zónu, výřez | vybere | stejně |
| Tah čáry, počátku, hranice zóny, výřezu | posun s přichycením, puštění = jeden krok | stejně, tah začíná po 4 px (dřív 3); navíc číslo + Enter, Backspace |
| Shift při tahu počátku, šikmé čáry, výřezu | nic | drží 0° / 90° |
| Shift u Dělit | čára přes celou plochu | stejně |
| Alt | bez přichycení | stejně |
| Dělit: klik | rozdělí | stejně; navíc vzdálenost číslem + Enter |
| Plocha: tah | obdélník | stejně; navíc šířka, Tab, výška, Enter |
| Esc | zruší práci a vrátí Výběr | stejně; je-li u Dělit napsané číslo, první Esc smaže jen číslo |
| V, X, Shift+X, Alt+X, R, O, B, L, mezerník, Delete | nástroje, zámek, směr, smazat | stejně |
| Šipky | nic | posunou vybranou čáru (10 / 100 / 1000 mm) |
| Vybraná čára | kóty ke krajům jen ke čtení | klik na číslo ho přepíše |
| Vybraný díl | bez kót | šířka, výška, odstupy; klik na číslo přepíše |
| Prostřední tlačítko při zapnutém Dělit / Plocha | výkres neposunulo | posune výkres |

Rozhodl Code (k potvrzení): (1) číslo při tahu je posun z dosavadní polohy, u Dělit vzdálenost od okraje dílu
(`navrh-deleni-ploch.md` 3.3). (2) Přepis šířky dílu posune jeho pravou čáru, a když tam žádná není, levou;
u výšky horní, pak spodní. (3) Tah s napsaným číslem po puštění myši čeká na Enter; stisk jinam ho zahodí.

## Dělení ploch D1 (2026-12-08; scéna `?ukazka=deleni-ploch`, stěna C v `?ukazka=dum`)

Návrh `docs/navrh-deleni-ploch.md` (schválen 2026-12-08, i D3). Hotovo:

- Jádro `packages/core/src/division/`: dělicí čáry (svisle / vodorovně, vazba od začátku / konce líce, od
  podlahy / stropu, konce na okraji, hranici zóny nebo jiné čáře), buňky z čar a hranic zón, podpisy buněk
  (`d1+ d2-`, stabilní při prodloužení stěny i posunu okna), díly = sousední buňky s typem a počátkem (i L, U).
  Data `room.coverings.divisions[wallId:strana]` (D3 přidá `floor` / `ceiling`).
- Migrace 79 → 80: plochy přes zóny (`wallRegions`) → čáry + díl, id dílu = id plochy (klíče počátku
  `#p1`, `#p1/p0` platí dál); kout sprchy v `dum` i `deleni-steny` vypadá stejně (test proti starým datům).
- Příkazy `covering.divide` (čára přes díl / buňku / zónu, Shift = přes plochu, bez polohy v polovině),
  `divideGrid` (n × m), `mergeParts` (jen přes hranu), `setPart`, `unmergePart`, `moveDivider`,
  `removeDivider`; dotaz `covering.division` (čáry, buňky, díly, sousedé, m², tvar). `addRegion` /
  `updateRegion` / `removeRegion` zůstaly jako zkratky nad díly. Přečíslování zón na jednom místě
  (`division/zone-remap.ts`, volá `setCoverings`).
- Plochy, spárořez dílu tvaru L (jeden počátek), výkazy, rozpiska, 3D a kóty hranic počítají z dílů.
- Výkres obkladu: nástroj **Dělit** (ikona, X, mezerník směr, Shift přes plochu, náhled se vzdálenostmi),
  **Plocha** (obdélník), výběr dílu klikem, Shift+klik více dílů, tažení dělicí čáry, menu pravého tlačítka,
  Delete = zrušit dělení; info box › díl: typ, m², Rozdělit Svisle / Vodorovně / n × m, Sloučit, Zrušit
  dělení; zóna: „Rozdělit“ → **Vodorovně**, nově Díly Svisle / 2 × 2. Lišta okna se zalamuje.
- Testy „navrh-deleni-ploch / …“ (jádro, příkazy, migrace, AI scénář `ai/scenario-division.test.ts`, okno
  `region-input.test.ts`, e2e `deleni-steny.spec.ts`), nápověda `sparorez.md` › Dělení ploch.

Rozhodl Code (D1, k potvrzení):

1. Buňky z **mřížky všech poloh čar** + sjednocení přes nepřerušené hrany (union-find) místo rovinného grafu
   z kouzelné hůlky (odchylka od bodu 5 návrhu): bez šikmých čar je to jednodušší a přesné; rovinný graf přijde
   s šikmými čarami v D2.
2. Díl sedí na buňce, když buňka splní všechny členy podpisu dílu (chybějící čára = splněno); při překryvu
   vyhrává pozdější díl (jako „pozdější plocha nahoře“).
3. `covering.setOrigin` dál bere parametr `region` = id dílu (`part` už znamená část `/p0` spárořezu).
4. Ve výkresu jde Shift+klikem vybírat jen díly; buňky zón sloučí AI přes `mergeParts › cells` nebo info box
   zóny (Díly). Výběr a smazání samotné čáry (Delete) až v D2 – v D1 se čára táhne, maže přes Zrušit dělení.
5. Přesná poloha čáry: tažení s přichycením, AI `d` + `from`; číslo do trackeru až v D2 (výkres obkladu
   tracker nemá). Ikona Dělit = ikona Rozdělit z lišty B.
6. Hranice dílu na obrysu panelu se nekreslí (obrys místnosti ji překryje silnějším perem) – výkres proti
   ploše přes zóny o tři neviditelné čáry kratší.
7. `divideGrid` dělí obálku cíle na stejná pole (bez `sizes`); zóna jako cíl = největší volná buňka zóny.

## Skladba × úprava povrchu (rozhodnutí uživatele 2026-12-08; scéna `?ukazka=skladba-uprava`, podlahy i v `?ukazka=dum`)

- **Platí a zůstává:** skladba (typ stěny / desky) = vrstvy s tloušťkou (zdivo, izolace, jádrová omítka, SDK,
  potěr, nášlapná vrstva); podlaha je samostatná deska se skladbou podlahy. Úprava povrchu tloušťku nemá
  a určuje vzhled a kladení. Praxe: česká DPS má skladby zvlášť a výpis povrchových úprav po místnostech zvlášť.
- **1 Kategorie materiálu Povrchové úpravy** (10. kategorie, hned za Omítkami; `FINISH_CATEGORY`): materiály
  knihovny úprav v ní, malby a štuková omítka bez šrafy; materiál „Omítka štuková“ pro typ štukové omítky.
  **Migrace 77 → 78** (`material/migrate-v77.ts`): materiály s původem v knihovně úprav → nová kategorie,
  vlastní beze změny, kategorie dostane úroveň priority Omítek projektu; doplní Výpis povrchových úprav.
  Staré kroky 13, 26, 43 zmrazené (otisky revize 03-3 beze změny).
- **2, 3 Omítka a dlažba zadané dvakrát** (`covering/finish-check.ts`, podlaha místnosti `covering/room-finish.ts`):
  upozornění (ne chyba) v info boxu › Povrchy (`CoveringWarnings.tsx`), dotaz **`covering.finishCheck`**,
  pole `warnings` v `covering.room`. Druh `plaster` = „štuková / dekorativní omítka“.
- **4 Kód odstínu** NCS / RAL, výrobce a výrobek u typu úpravy (`COVERING_TYPE_FIELDS`, okno typů › Povrchy;
  `coveringType.list` je vrací); jen informace, barvu dává materiál. Bez migrace (nepovinná pole).
- **5 Výpis povrchových úprav** (`ROOM_FINISHES_SCHEDULE`, zdroj Místnosti, pole `schedule/room-finish-fields.ts`):
  číslo, název, skladba podlahy, nášlapná vrstva, podlaha, sokl, stěny po zónách, výška obkladu, strop,
  odstín, výrobek, upozornění.
- Testy: `covering/finish-check.test.ts`, `schedule/room-finishes.test.ts`, `material/migrate-v77.test.ts`,
  `samples/skladba-uprava-sample.test.ts`, AI `ai/scenario-finishes.test.ts`, e2e `skladba-uprava.spec.ts`;
  nápověda `typy-uprav.md` › Skladba, nebo úprava povrchu? a Výpis povrchových úprav, `materialy.md`.

## Připomínky k výkresu obkladu (2026-12-07; scény `?ukazka=rozpiska-obkladu`, `?ukazka=pocatek-sparorezu`, `?ukazka=deleni-steny`, `?ukazka=nika-strop`)

- **D – strop a niky ve výměrách:** výkres celé místnosti kreslí strop vždy (i malbu), rozpiska sčítá m² všech
  úprav včetně stropu a stran nik (Rozhodl Code 5 – rozhodnutí uživatele). Nika v koupelně scény i domu
  `?ukazka=dum` (`samples/niche.ts`), krok AI `ai/scenario-tile-parts.test.ts`, e2e `rozpiska-obkladu.spec.ts`.

- **A – rozpiska úprav se vzorky:** pod výkresem tabulka (`room-elevation/legend.ts`, data `legend-rows.ts`,
  vzorek `legend-swatch.ts`): číslo + čtvereček vzorku (barva z funkce grafiky, zmenšený spárořez typu s vazbou
  a natočením, perem a barvou spár), úprava, formát, spára, plocha, celé / řezané / úzké řezy; řádek = vzorek
  + mezera, text na středu vzorku. `paperSizes.legendSwatch` (8 mm) a `legendRowGap` (2 mm), příkaz
  `display.setPaperSizes`, dotaz `roomElevation.list › legend`. Testy `room-elevation/legend.test.ts`, krok AI
  ve `scenario-tile-drawing.test.ts`, ukázka `samples/obklad-pripominky-sample.test.ts`, e2e
  `rozpiska-obkladu.spec.ts`; nápověda `sparorez.md` › Rozpiska.
- **B – posun počátku spárořezu:** úchyty počátku (bílý kroužek s křížkem) ve výkresu v každé podrobnosti
  (`ui/room-elevation/origin-overlay.ts`, vstup `origin-input.ts`), nápověda ve stavovém řádku nad úchytem,
  tlačítko **Posunout počátek** v liště výkresu (jeden klik na bod stěny) a v info boxu › Spárořez (podlaha =
  nástroj `tileOrigin` v půdorysu, stěna = otevře výkres s volbou bodu). Přichytávání ve výkresu
  `room-elevation/origin-snaps.ts` (rohy, podlaha / strop, hrany zón, osa a hrany otvorů, parapet, nadpraží,
  střed), v půdorysu běžné přichytávání aplikace; vodítka a popisek „osa otvoru × hrana zóny · X / Y od rohu“.
  `covering.setOrigin` nově i s bodem `at`, dotaz `covering.originPoints`. Testy `origin-snaps.test.ts`,
  `apps/web/src/ui/room-elevation/origin-input.test.ts`, krok AI ve `scenario-tile-drawing.test.ts`, e2e
  `rozpiska-obkladu.spec.ts`; v `?ukazka=dum` je počátek stěny koupelny s oknem v ose okna.
- **C – volné dělení líce stěny:** plochy přes zóny (`CoveringRegion`, `room.coverings.wallRegions`,
  `covering/regions.ts`): obdélník s vlastním typem a počátkem spárořezu (`wallId:strana#p1`), svislé hrany
  vázané na začátek / konec líce; plochy v `wall-surfaces.ts` (ze zón se vyříznou), spárořez bez navázání
  přes roh. Příkazy `covering.addRegion / updateRegion / removeRegion`, `covering.setOrigin › region`, dotazy
  `covering.faceZones › regions`, `covering.originPoints` (záznam na plochu), `covering.tiles › region`.
  Výkres: obrys a kóty hran (`room-elevation/draw-regions.ts`, `draw-dims.ts`), zásah a kreslení
  (`room-elevation/regions.ts`), přichycení i k hranám ploch. Okno: Svislé dělení / Plocha v liště,
  `ui/room-elevation/region-input.ts`, `region-overlay.ts`, info box `CoveringRegionPick.tsx`, Delete.
  Použití typu, náhrada při smazání, celistvost, rozdělení stěny. Testy `commands/covering/region.test.ts`
  (C1–C6), `room-elevation/regions.test.ts` (C7–C10), `region-input.test.ts` (C11–C13), krok AI
  ve `scenario-elevation-zones.test.ts`, e2e `deleni-steny.spec.ts`; scéna `?ukazka=deleni-steny`, v domě
  kout sprchy v koupelně. Průzkum a rozhodnutí: `navrh-pohled-steny-edit.md` část 6.

## Úpravy povrchů v pohledu na stěnu (2026-12-07; scéna `?ukazka=pohled-steny-edit`, sprcha i v `?ukazka=dum`)

- Návrh a průzkum praxe: `docs/navrh-pohled-steny-edit.md` (schválen uživatelem 2026-12-07, výchozí rozsah
  „Celá místnost“).
- Jádro: `covering/zone-edit.ts` (změna / rozdělení / sloučení zóny, `zoneTarget` = čí zóny se mění),
  příkazy `covering.setZone`, `covering.splitZone`, `covering.removeZone`, `covering.clearOverrides`
  (`commands/covering/zone.ts`); `room-elevation/zones.ts` (pásy zón ve výkresu, zásah hranice / plochy),
  `room-elevation/zone-snaps.ts` (výšky k přichycení: celé řady, parapet, nadpraží, výšky jiných stěn);
  dotaz `covering.faceZones`; `roomElevation.list` má u panelu `x0` (levý okraj ve výkresu).
- Aplikace: okno výkresu – klik do pásu = výběr zóny (obrys, info box › Povrchy › Zóna: typ, horní hrana,
  Rozdělit, Sloučit s horní), tažení hranice s náhledem, vodítkem a popiskem přichycení (Alt volně), lišta
  dole: Úpravy Místnost / Stěna (pamatuje se), Přichytit, paleta typů (klik = štětec, Esc konec; tažení na
  pás); Ctrl obrátí rozsah jedné akce; hvězdička u stěny s vlastními zónami; „Sjednotit“ v info boxu.
- Testy `covering/zone-edit.test.ts`, `commands/covering/zone.test.ts`, `room-elevation/zones.test.ts`,
  AI `ai/scenario-elevation-zones.test.ts`, web `ui/room-elevation/zone-input.test.ts`, ukázka
  `samples/vykres-obkladu-sample.test.ts`, e2e `vykres-obkladu-edit.spec.ts`; nápověda `napoveda/prvky/sparorez.md`.

## Typy úprav povrchů – okno typů (2026-12-07; scéna `?ukazka=povrchy-typy`)

- Editor typů › záložka **Povrchy** (i info box místnosti › Povrchy › Typy úprav…): seznam po druzích
  s počtem místností, + Nový typ (druh), Z knihovny úprav (`coveringType.load`, kopie s původem), náhled
  výseku se spárořezem z jádra (`tileLayout`), vlastnosti z popisu parametrů (`COVERING_TYPE_FIELDS`,
  `TILE_FIELDS`, SchemaForm), Kopie, Smazat s náhradou.
- Jádro: druh **stěrka** (`skim`), formát má **vazbu** (`bond`: stack / half / third) a **natočení**
  (`rotation`, °), podhled může mít formát (kazetový, `layoutTile` = rastr os profilů minus profil),
  `coveringType.delete` používaného typu jen s `replacementId` (null = bez úpravy), dotaz
  `coveringType.library`, `coveringTypeUsage`. Knihovna: Podhled kazetový 600×600 a 600×1200, Stěrka.
  Migrace 26 → 27 má zmrazený obsah knihovny (otisky migrací).
- Testy `commands/covering/type-commands.test.ts`, AI `ai/scenario-covering-types.test.ts`, ukázka
  `samples/povrchy-typy-sample.test.ts`, e2e `typy-povrchu.spec.ts`; nápověda `napoveda/prvky/typy-uprav.md`.

## Vazba a natočení spárořezu (2026-12-07)

- `tileLayout` (jádro, `tiling.ts` + `tile-grid.ts` + `tile-frame.ts`): řady posunuté podle vazby (na střih
  = průběžné svislé spáry, na půl / na třetinu = svislé spáry po řadách), natočení = plocha se otočí kolem
  počátku do os dlaždice, mřížka se spočítá a kusy i spáry se otočí zpět. Volitelný pevný počátek (`pin`)
  pro navazující plochy. Vše ostatní (půdorys, 3D, výkres obkladu, výkaz, dotazy) bere výsledek beze změny.
- Testy `covering/tile-bond.test.ts`, krok AI ve `scenario-covering-types.test.ts`, ukázka a výkres obkladu
  v `povrchy-typy-sample.test.ts`, e2e `vazba-dlazby.spec.ts`.

## Ostění a spáry přes roh (2026-12-07)

- Ostění (`jambs.ts`) nese `run` a `jambAt` (rozsah otvoru v líci a hloubka); `tile-links.ts › jambOrigin`
  připne počátek mřížky ostění na líc stěny (stejná stěna, strana, úsek, zóna): boky pokračují řadami, nadpraží
  a parapet sloupci řady nad / pod otvorem (s vazbou), u hrany ostění celá hrana dlaždice, dno niky jako stěna.
- Volba místnosti `coverings.tileWrap` (příkaz `covering.setTileWrap`, info box › Spárořez › Navázat spáry
  přes roh, dotaz `covering.room › tileWrap`): `wrapOrigins` rozvine stěny stejné zóny a typu od nejdelší
  oběma směry po obvodu; navázané stěny mají klíč a posun hlavní stěny (tažení kterékoli posune pás).
- Testy `covering/tile-links.test.ts`, krok AI ve `scenario-covering-types.test.ts`, e2e v
  `typy-povrchu.spec.ts`, ukázka `povrchy-typy` (okno s ostěním, spáry přes roh), nápověda `sparorez.md`.

## Kazetový podhled (2026-12-07)

- Typ podhledu s formátem (`layoutTile`: rastr os profilů − profil = kazeta), knihovna 600×600 a 600×1200
  (minerální kazeta, profil 24 mm šedý, na střed). Rastr ve 3D na stropní ploše, ve výkresu obkladu celé
  místnosti v pohledu nahoru (zrcadlově), počty kazet ve výkazu dlaždic, v `covering.tiles` a v info boxu.
  Ukázkový dům: kuchyně má kazetový podhled 600×600.
- Testy `covering/ceiling-grid.test.ts`, `view3d/ceiling-grid-3d.test.ts`, krok AI, e2e v `typy-povrchu.spec.ts`.

## Průzkum praxe (2026-12-07, krátký, web)

- Kladečský plán / „spárořez“ je běžný výstup návrhářů koupelen pro obkladače: pohledy stěn, plán dlažby,
  materiály, lišty a spárovací hmota; spárořez odsouhlasuje investor
  ([ptacek.sk katalog](https://www.ptacek.sk/media/sd_attachment/s/k/sk-katalog-kupelni-26.pdf),
  [smlouvy.gov.cz – rekonstrukce místnosti](https://smlouvy.gov.cz/smlouva/soubor/26798159/P%C5%99%C3%ADloha%20%C4%8D.%201.%20Rekonstrukce%20m%C3%ADstnosti.pdf),
  [estav.cz](https://www.estav.cz/cz/2175.jak-si-ne-oblozit-koupelnu/gallery?thumbs=1)).
- Sada výkresů koupelny: půdorys, **čtyři pohledy stěn každý zvlášť** (rozvinutý pás jsem nenašel), schéma
  obkladu; pohled se jmenuje podle směru pohledu
  ([coohom](https://www.coohom.com/article/working-drawings-for-bathroom-design-secrets-pros-swear-by)).
- Rozvržení: od osy stěny posunuté tak, aby u rohů nezbyl úzký řez; mez ořezu asi třetina dlaždice nebo
  ~50 mm (obkladači „ne pod 10 cm“); vodorovné spáry podle dolní a horní řady, horní řez pod půl dlaždice →
  posun o půl výšky ([Fine Homebuilding](https://www.finehomebuilding.com/project-guides/tiling/tiling-bathroom-walls-layout),
  [denik.cz](https://www.denik.cz/bydleni/obloz-a-poloz-si-sam-20140711.html)). Spára 2 mm (do 150 mm), 2–8 mm
  u velkých formátů ([hornbach.cz](https://hornbach.cz/navody/jak-pripravit-podklad-pro-dlazbu-a-obklady)).
- Revit: Split Face + Paint, nebo Parts / Divide Parts (citlivé na změny stěny); Archicad: 2D výplň, vektorová
  šrafa materiálu, nebo obklad jako tenká stěna; řezy a plochy počítá jen doplněk ArchiTiles
  ([Autodesk](https://help.autodesk.com/cloudhelp/2022/ENU/Revit-Model/files/GUID-4EA91033-A8E8-47F3-8D1C-2AB92CA7A935.htm),
  [Graphisoft fórum](https://community.graphisoft.com/t5/Modeling/What-is-the-best-way-to-tile-a-bathroom/td-p/39668)).
- Strop: pohled nahoru zrcadlově (reflected ceiling plan) = orientace půdorysu
  ([RoomSketcher](https://www.roomsketcher.com/?p=23428), [Bricsys](https://help.bricsys.com/en-us/document/bricscad-bim/design-documentation/define-reflected-ceiling-plan)).
- Nenalezeno (rozhodnuto podle Revitu / Archicadu, viz Rozhodl Code): značení stěn A–D, symbol počátku,
  zvýraznění úzkých řezů, legenda, měřítko, tloušťky čar.

## Hotovo (výkres obkladu, 2026-12-07; scéna `?ukazka=vykres-obkladu`, koupelna i v `?ukazka=dum`)

- Jádro `room-elevation/`: pohled projektu `model.roomElevations` (místnost + stěna `wallId:strana` nebo
  celá místnost, měřítko výchozí 1:25, styl, místní úpravy; migrace 75 → 76). Kresba `drawRoomElevation` se
  počítá z ploch povrchů a spárořezu (nic se neukládá): panel na každý úsek líce (pohled zevnitř), výplně zón,
  hranice zón přerušené v otvorech, obrysy otvorů, obrys perem řezu; střední podrobnost + spáry, úzké řezy
  (výplň) a počátek (křížek s kroužkem); jemná + rozměry řezaných kusů. Kóty: výšky zón vlevo, výšky otvorů
  vpravo, řetězec otvorů a délka dole, nadpis „Pohled A“. U celé místnosti druhá řada: dlažba podlahy a obklad
  stropu (pohled nahoru zrcadlově), mají-li formát. Pod výkresem legenda úprav (formát, spára, m², celé +
  řezané, úzké řezy). Grafika jen přes funkci grafiky (`look.ts`).
- Příkazy `roomElevation.create / update / delete` (update i podrobnost), dotaz `roomElevation.list` (stěny,
  otvory, počátky a jejich poloha ve výkresu). Smazání místnosti smaže i její výkresy.
- Posun počátku: `elevationOrigins` + `originParams` → stejný příkaz `covering.setOrigin` jako v půdorysu.
- Aplikace: výkres v okně jako řez (záložka, výběr, styl, podrobnost, měřítko), tažení křížku s náhledem
  a jedním příkazem (jedno Ctrl+Z), Obsah → Projekt → Výkresy obkladu (klik, dvojklik přejmenuje, Delete),
  info box místnosti → Povrchy → Výkres obkladu / Pohled na stěnu.
- Testy `room-elevation/*.test.ts`, AI `ai/scenario-tile-drawing.test.ts`, ukázka
  `samples/vykres-obkladu-sample.test.ts`, e2e `vykres-obkladu.spec.ts`; nápověda `napoveda/prvky/sparorez.md`.

## Rozhodl Code (k potvrzení)

Skladba × úprava povrchu (2026-12-08):

37. Kategorie **Povrchové úpravy** hned za Omítkami; priorita spojování = úroveň „Omítky a malby“ (úpravy
    nejníž, Archicad dává povrchovým materiálům nejnižší prioritu). Migrace dá kategorii úroveň, kterou mají
    v projektu Omítky – spoje existujících projektů se nezmění.
38. Výchozí šrafa kategorie = **bez šrafy** (úprava nemá tloušťku, v řezu je nanejvýš čára; Revit finish
    materiály bez Cut Pattern). V knihovně bez šrafy malby a štuková omítka (dřív šrafa omítek), Sádrokarton
    podhledu má dál šrafu sádrokartonu. Staré projekty si šrafu nechají (migrace mění jen kategorii).
39. Do nové kategorie všech 9 materiálů knihovny úprav (i Sádrokarton a Kazeta podhledu); ve starém projektu
    podle původu (`source.libraryId`), ne podle názvu. Jádrová „Omítka“ základní knihovny zůstává v Omítkách.
40. Materiál knihovny úprav „Omítka“ se jmenuje **„Omítka štuková“**: nový projekt má vlastní materiál úpravy
    (typ „Omítka štuková“ dřív sdílel jádrovou Omítku skladby, protože stejné jméno = stejný materiál). Staré
    projekty se nepřejmenují (název je klíč materiálu).
41. Druh `plaster` má popisek „štuková / dekorativní omítka“ (id beze změny, žádná migrace).
42. **Kontrola omítky:** líc stěny v místnosti s úpravou druhu `plaster` (zóny i plochy přes zóny) a krajní
    vrstva skladby na téže straně (kterýkoli výškový pás) s funkcí povrch z materiálu kategorie Omítky.
    Čela a ostění se nekontrolují; jedno upozornění na stěnu, stranu a typ.
43. **Kontrola dlažby:** jen úprava podlahy druhu dlažba a podlahovina (stěrka ne). Podlaha místnosti = deska
    podlahy navázaná na místnost, jinak deska podlahy téhož podlaží a varianty, ve které leží bod místnosti.
    Nášlapná vrstva = horní vrstva skladby s funkcí povrch. Tři upozornění: bez desky podlahy, skladba bez
    nášlapné vrstvy, jiný materiál (jen když má úprava materiál).
44. Upozornění se neukládají (počítají se z modelu, základ 4); info box ukáže každý text jednou, žlutě nahoře
    v sekci Povrchy; panel Kontrola (`model.check`) je zatím nemá.
45. **Kód odstínu** je jedno pole: NCS nebo RAL na začátku (velikost písmen a mezery se srovnají, „ral9010“ →
    „RAL 9010“), jiný systém = chyba příkazu. Výrobce a výrobek volný text (Revit Identity Data Manufacturer /
    Model). Nepovinná pole bez migrace: chybí = neurčeno, prázdný text pole odebere; kopie typu je převezme.
46. **Výpis povrchových úprav** = výchozí výkaz ze zdroje Místnosti, žádný nový zdroj (základ 8). Nová pole
    zdroje se počítají, jen když je výkaz má. „Podlaha“, „Stěny“, „Strop“ (text razítka) beze změny; nové
    „Stěny po zónách“ přidá typy, které mají jen některé stěny. Sokl = název + výška zóny; výška obkladu =
    rozsah horních hran zón a ploch obkladu („1,50–2,10 m“, „do stropu“).
47. Ukázkový dům: podlahy místností jsou kopie „Podlaha anhydrit s dlažbou 150“ / „s vinylem 150“ – potěr je
    o nášlapnou vrstvu tenčí, celková tloušťka 150 zůstane (horní líc nosné desky −150 sedí); malba a obklad mají
    kód odstínu a vymyšleného výrobce. Knihovna typů desek zatím skladbu s nášlapnou vrstvou nemá.

Typy úprav (2026-12-07):

10. Okno typů úprav je záložka Povrchy v Editoru typů (jako stěny, zábradlí), ne samostatné okno; vzor
    Ardit Správce typů / Revit Type Properties. Nový typ se zakládá podle druhu (Revit Duplicate + druh).
11. Smazání používaného typu chce náhradu jako materiál (Revit: smazání typu smaže prvky – tady by zmizely
    povrchy, proto náhrada); AI musí náhradu napsat výslovně, `null` = bez úpravy.
12. Načtení z knihovny typ, který projekt už má (podle původu), odmítne – jako `wallType.load`.
13. Kazetový podhled = druh podhled s formátem; šířka × výška = rastr os profilů (modul), spára = šířka
    profilu (24 mm), kazeta = rastr − profil. Výchozí zarovnání na střed (symetrické okrajové kazety).
14. Vazba posouvá řady ve směru šířky dlaždice; natočení je úhel mřížky kolem počátku (proti směru hodin
    v rovině plochy, u podlahy v půdorysu).

15. Rozměr řezu natočené dlažby (jemná podrobnost, úzký řez) se měří v osách dlaždice, ne vodorovně.

16. Spáry přes roh jsou volba místnosti (ne typu): navázání je rozhodnutí o rozvržení konkrétní místnosti
    jako posun počátku (ArchiTiles „průběžně“, obkladač volí podle místnosti). Výchozí vypnuto = každá stěna
    vlastní zarovnání (dosavadní chování). Pás začíná na nejdelší stěně, nenavazující roh vychází naproti.
17. Ostění navazuje na stěnu vždy (bez volby) – praxe: celá (továrně rovná) hrana dlaždice na vnější hraně
    ostění, řez k rámu; ostění na střih a bez natočení (natočený obklad stěny ostění nenavazuje).
18. Ostění se ve výkresu obkladu nekreslí (v pohledu na stěnu je vidět jen hranou, jako Revit Interior
    Elevation); spárořez ostění je vidět ve 3D a počítá se ve výkazu dlaždic.

19. Kazetový podhled leží ve výšce stropní plochy místnosti (výška místnosti), závěs pod deskou se zatím
    nemodeluje; v ukázkovém domě má kazetový podhled kuchyně (jinde se v rodinném domě nepoužívá).

Připomínky k výkresu obkladu (2026-12-07):

27. Rozpiska = tabulka se záhlavím a čarou pod ním (rozpiska / legenda materiálů výkresu interiéru), bez mřížky
    buněk; vzorek 8 × 8 mm, mezera řádků 2 mm (≥ výška textu 1,8 mm), čísla zarovnaná vpravo. Značka = pořadové
    číslo v pohledu (1, 2, …), ne kód typu – typy kód nemají; na stěnách se značky nekreslí (vzorek stačí).
28. Vzorek velkého formátu se zmenší tak, aby po delší straně byly aspoň 3 dlaždice (jinak by 600×1200 ve
    čtverečku 1:25 = 200 mm nemělo spáru); malý formát zůstane v měřítku výkresu. Úzké řezy ve vzorku nejsou.
29. Rozpiska se kreslí jen s viditelnou vrstvou úprav povrchů (bez výplní na stěnách by vzorky nic neříkaly).
30. Velikosti na papíře jsou nově nastavitelné příkazem `display.setPaperSizes` (všechny klíče); okno nastavení
    velikostí v rozhraní zatím není (stejně jako u ostatních velikostí na papíře).
31. Příčina „nenašel jsem, jak pohnout spárořezem“: křížek byl jen ve střední a jemné podrobnosti, 4 mm, na
    obrysu stěny a bez nápovědy. Úchyt je teď vždy (i v hrubé), bílý kroužek, nápověda ve stavovém řádku.
32. Přichytávání počátku ve výkresu po osách zvlášť (vodorovně a svisle, jako Revit Align k referencím);
    při shodě dvou bodů má přednost roh / hrana zóny / otvor, střed stěny je poslední. Tolerance 10 px.
33. **Posunout počátek** = jeden klik a konec (jako Revit Move s jedním cílem); Esc zruší. V půdorysu se
    používá běžné přichytávání aplikace (rohy, středy, osy, průsečíky), ne vlastní seznam.
34. `covering.setOrigin` přijme buď `offset`, nebo bod `at` (rovina plochy, mm) – posun se dopočítá z vazby
    a zarovnání typu; u spár přes roh se zapíše do řídicí stěny pásu.
35. Volné dělení: zóny zůstávají, navíc plochy přes zóny (obdélník, pozdější nahoře) – podrobně
    `navrh-pohled-steny-edit.md` část 6 (body 1–7). Svislé dělení = plocha k bližšímu rohu na celou výšku;
    hrany vázané na bližší konec líce; obecný mnohoúhelník zatím ne.
36. **Rozhodnutí uživatele 2026-12-07:** každá oddělená část líce má vlastní počátek a křížek – výšková zóna,
    kus zóny oddělený otvorem (dveře v soklu), plocha přes zóny i její kusy. Klíč části `wallId:strana/r0z1p0`
    (úsek, zóna, pořadí části zleva), u plochy `…#p1/p0`; výchozí každá část své zarovnání (obálka části).
    Posun bez vlastního klíče části se bere z klíče líce (starší soubory, `covering.setOrigin` bez `part` =
    celá stěna). `at` bez `part` zapíše část, do které bod padne (na hraně dvou částí větší). Se spárami
    přes roh (`tileWrap`) se zóny nedělí – stěny táhne hlavní stěna jako dřív („navázat na sousední část“);
    plochy přes zóny se dělí vždy. Ostění navazuje na část líce u své hrany. Podlaha a strop se nedělí.
    **Změna – rozhodnutí uživatele 2026-12-08:** podlaha a strop se budou dělit na díly stejně jako stěny
    (`navrh-deleni-ploch.md`, etapa D3); do té doby platí věta výše.
    Kusy pod 1 cm² (šum ořezu) patří k největší části.

Úpravy v pohledu (2026-12-07):

20. Výchozí rozsah úprav ve výkresu = celá místnost (rozhodnutí uživatele 2026-12-07); stěna, která už vlastní
    zóny má, se upravuje vždy ve svých (co vidím, to měním) – Revit Paint mění jen kliknutou plochu.
21. Sloučení zóny: horní zóna převezme rozsah odebrané (poslední se slučuje se spodní).
22. Rozdělit v info boxu dělí v polovině pásu (zaokrouhleno na 10 mm, u zóny ke stropu 1 000 mm nad spodkem);
    hranice se pak dotáhne ve výkresu (přichycení), ne zadáním výšky předem.
23. Přichycení výšky: horní hrana celé řady zóny pod hranicí (od rohu z rozvržení, na střed / na osu jen
    výšky, kde řady po přepočtu znovu sednou; natočený obklad bez řad), parapet, nadpraží, výšky zón jiných
    stěn; dosah 8 px, jinak po 1 mm; Alt nebo „Přichytit“ vypne.
24. Paleta typů je v liště okna (dole), ne v Obsahu; ukazuje typy pro stěny + „bez úpravy“; štětec i přetažení
    platí i na podlahu a strop ve druhé řadě (`covering.assign`), ale jen typ, který tam patří (stěrka ano,
    malba na podlahu ne – hláška). Po sloučení zón nebo Sjednotit se výběr zóny zruší (líc zůstane).
25. Klik na hranici bez tahu vybere zónu pod hranicí (v malém přiblížení je hranice široká jako pás).
26. Svislé dělení zóny (obklad jen v části délky líce, kout sprchy) – hotovo jako plochy přes zóny (krok C, 35).

Výkres obkladu:

1. Stěny každá zvlášť vedle sebe (praxe), ne spojitý rozvinutý pás; mezera 32 mm na papíře.
2. Označení A, B, C…: A = stěna, na kterou se díváme nejvíc k +Y (sever modelu), dál po směru hodin = stěna
   vpravo (Revit Interior Elevation má 4 šipky S, V, J, Z); pohled na jednu stěnu si označení ponechá.
3. **Rozhodnutí uživatele 2026-12-07:** úzké řezy se ve výkresu ve výchozím stavu **nezvýrazňují** (červené
   dlaždice mátly – vypadaly jako jiná dlažba; v praxi se řezy ve výkresu obkladu barvou běžně neoznačují,
   kontrolují se v rozpisce a výkazu). Zvýraznění je volitelné: přepínač „Úzké řezy“ v liště okna výkresu =
   `roomElevation.update` `narrowCuts: true` (pro každý výkres zvlášť). Zapnuté = světle červená výplň
   (`NARROW_CUT_FILL`) jako vlastní výchozí grafika (patro 1), pravidlo nebo styl ji přepíše. Počet úzkých
   řezů je v info boxu a rozpisce vždy. Mez úzkého řezu beze změny (`narrowLimit`: třetina, aspoň 50 mm).
4. Počátek spárořezu = křížek s kroužkem 4 mm na papíře (`paperSizes.tileOriginMark`), pero pohledu úpravy.
   **Rozhodnutí uživatele 2026-12-07:** křížek leží přesně na křížení spár nejblíž počátku (roh dlaždice
   v ose spáry: od rohu −spára/2, na osu 0, na střed −(dlaždice + spára)/2, natočený s mřížkou;
   `crossOffset`, `TileLayout.cross`), ve výkresu i v půdorysu; tažení a klik přichytí křížení ke stěnám,
   otvorům, hranám zón a ploch; `covering.setOrigin at` = bod křížení. Uložený posun zůstává posunem
   počátku vůči bodu zarovnání (starší soubory beze změny vzhledu spárořezu).
5. **Rozhodnutí uživatele 2026-12-07 / D** (dříve Rozhodl Code: podlaha i strop jen s formátem dlaždic):
   strop (zrcadlově) se v pohledu celé místnosti kreslí **vždy**, i malba bez formátu, aby rozpiska dala
   m² barvy; podlaha (půdorys dlažby) dál jen s formátem dlaždic. Strop se svislým posunem obráceně (tah
   nahoru ve výkresu = křížek jde s myší). Niky: dno (zadní plocha) je ve výkresu vidět na svém místě
   ve stěně i se spárořezem, boky, nadpraží a parapet se nekreslí, ale sčítají se do rozpisky (`counted`
   u panelu, `room-elevation/panel-jambs.ts`); dotaz ploch, výkaz i 3D je počítaly už dřív (ověřeno testy
   `room-elevation/niche-ceiling.test.ts`, `view3d/surface-sheets.test.ts`).
6. Výchozí styl výkresu: styl prvního půdorysu, je-li hrubý (Studie), tak první se střední podrobností
   (Projekt) – výkres obkladu bez spár nedává smysl. Měřítko 1:25 (praxe 1:20–1:25).
7. Kóty jsou generované (ne uložené kóty), stejná kresba jako délková kóta v řezu, nastavení kót stylu.
8. Smazání místnosti smaže i její výkresy obkladu (pohled bez místnosti nemá co kreslit), smazání stěny
   výkres jedné stěny nesmaže – jako Revit (pohled zůstane, kreslí hlášku); celistvost modelu je čistá.
   Doplněno 2026-12-07 (fronta R1207-5): výkres bez stěny pozná dotaz (`faceMissing`) a lišta v okně výkresu
   nabídne přesměrovat ho na jinou stěnu (`roomElevation.update` wallId + side), na celou místnost nebo smazat;
   automatické přesměrování při novém nakreslení stěny se nedělá (Revit ani Archicad pohled nepřevádí).
9. Změna stylu výkresu zruší místní úpravy včetně podrobnosti (stejně jako u řezu).

## Otevřené

- **Ovládání výkresu obkladu – návrh k odsouhlasení** (`docs/navrh-ovladani-vykresu-obkladu.md`, připomínka
  uživatele 2026-12-08): nástroje a vlastnosti v okně výkresu, výchozí Výběr, výběr dělicí čáry s kótou.

- **Dělení ploch D2 a D3 – hotovo, schváleno uživatelem 2026-12-14** (SCHEMA 105; ukázky `deleni-sikme`,
  `deleni-podlahy`): šikmá čára, vazba na otvor, spára, posun šikmé čáry; ve výkresu obkladu tři nástroje
  Dělit svisle (X) / vodorovně (Shift+X) / šikmo (Alt+X). D3 podlaha a strop: příkazy, výkazy, kresba.
  Rozhodl Code v `navrh-deleni-ploch.md` část 7 potvrzeno. Další: D3b (nástroj myší pro podlahu a strop).

- **D3b – dělení podlahy a stropu myší** (2026-12-14, ukázka `deleni-podlahy`) – **schváleno uživatelem
  2026-12-14**, přepínač zapnut natrvalo; Rozhodl Code potvrzeno: 1) v půdorysu tři ikony **Dělit
  podlahu** v info boxu místnosti › Povrchy (X je v půdorysu Rozdělit stěnu; Revit má Split Face v Modify bez vlastní klávesy), nástroj pracuje ve vybrané místnosti,
  mezerník / Shift / Alt jako ve výkresu; 2) strop se dělí jen ve výkresu obkladu (Revit ho dělí v pohledu
  podhledů, ten nemáme); 3) klik do dílu podlahy vybrané místnosti má přednost před deskou pod ní, Delete
  s vybraným dílem nebo čárou nesmaže místnost; 4) přichycení podlahy: spáry, rohy obrysu (i vnitřní roh L),
  hrany dílů, okraje, jinak přichytávání půdorysu; 5) vazba čáry podlahy / stropu v panelu: od levého /
  pravého / spodního / horního okraje.

- **Skladba × úprava (2026-12-08):** knihovna typů desek bez skladby podlahy s nášlapnou vrstvou (návrh: P3
  s dlažbou, P4 s vinylem na pokyn); upozornění v panelu Kontrola; kód odstínu v rozpisce výkresu obkladu;
  kontrola omítky na ostění a čelech; kontrola omítky jen v pásu, kde zóna leží (teď kterýkoli pás).

- Kazetový podhled: svítidla a výústě v rastru (až budou prvky TZB), závěsná výška podhledu pod stropem
  (dnes rastr leží na stropní ploše místnosti), obvodový L-profil jako čára.
- Zařizovací předměty (vana, WC, umyvadlo) v pohledu – až budou v modelu.
- Ostění v pohledu jako proužky kolem okna (rozvinuté boky a nadpraží), zarovnání na osu zařizovacího
  předmětu.
- Výkres obkladu na listu (etapa 7), tisk / PDF; uložené kóty a popisky v pohledu (anotace pohledu).
- Karta prvku v okně výkresu (výběr zóny hotový 2026-12-07); svislé dělení zóny (obklad jen v části délky
  líce, např. kout sprchy) – zóna s rozsahem u0–u1.
- Fronta nálezů: R1207-4 (výkon tažení počátku).
