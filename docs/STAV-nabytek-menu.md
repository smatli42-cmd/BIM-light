# Stav: levý panel nábytku (menu nábytku)

Zadání `docs/maketa-menu-nabytku.md` (schváleno 26. 12. 2026), **zapnuto natrvalo 26. 12. 2026** (etapy 1–6, uživatel:
„Ano, zapnout“), ukázka `?ukazka=menu-nabytku`, nápověda `docs/napoveda/prvky/nabytek-panel.md`.
Panel platí pro skříň, stůl, lavici, pult, volnou desku, polici, sestavu i předmět.
Etapa 7 (výklop, LED, nohy z AI, ukázka `?ukazka=vyklopy-nohy`): schváleno 26. 12. 2026.

## Zapnutí (26. 12. 2026): co se smazalo a kam se to přesunulo

| Dosud | Teď |
| --- | --- |
| Panel skříně a sestavy, palety obou editorů | záložky Přidat a Nastavit, paleta zkratek |
| Nástroj *Skříň na míru* s poli v info boxu, úvodní formulář nové skříně, nabídka Nábytek | paleta *Nábytek* › *Nový kus nábytku* (prázdný korpus má stejná pole) |
| *Knihovna nábytku…* v paletě | *Nový kus nábytku*, odtud *Otevřít okno Knihovna…* |
| Shift + klik na ikonu ubere jednu věc | totéž, i Ctrl + klik a − na obrázku (vráceno 27. 12. 2026) |
| Styl čela příkazem `cabinet.setFrontStyle` | panel volá `cabinet.setFrontLook` (umí i rozsah), starý příkaz zůstal pro AI |

Zrušené bez náhrady: jen *Výkres samotné skříně* a *Kóty po dílcích* (E5-1).

## Etapa 1 (26. 12. 2026): kostra, Vnitřek, deska k příčce

- Panel `apps/web/src/ui/cabinet-menu/`: `catalog.ts` (co kde je, jen data), `fn-texts.ts` (názvy), `targets*.ts`
  (co udělá klik), `groups/` (obsah skupin), `set-*.tsx` (Nastavit), `pics/` (obrázky, znovu použitelné přes `<Pic>`).
  Stav `session/cabinet-menu.ts`, nástroj s náhledem `session/cabinet-inside-tool.ts` + `cabinet-editor/inside-tool.ts`.
- Jádro: `cabinet.addInside`, `cabinet.equalizeSpaces`, `cabinet.joinSpaces`; `cabinet.setSpaceSize` drží zadanou míru
  i mezi pevnými díly. Náhled i příkaz počítá jedna funkce (`planInside`). Formát dat se nezměnil.
- Soupis funkcí hlídá `soupis.test.tsx`: každý řádek dokumentu musí mít v panelu tlačítko nebo pole.

## Etapa 2 (26. 12. 2026): díly z AI a čalouněný panel rukou

- **Čalounění:** nahoře *Celá deska / Panel*. Panel, sedák, opěrák i díl z knihovny se vezmou do ruky a klikem položí
  v pohledu Čelo, Řez, Půdorys, ve 3D, na rozvinutou desku a v řadě skříní.
- **Čalounění v editoru** (pokyn uživatele 26. 12. 2026: „je to stejné jako u pracovní desky“):
  1. zakládá se a nastavuje v editoru skříně a sestavy (skupina *Čalounění a díly*, `ui/assembly-editor/AssemblySoft.tsx`);
  2. v projektu jen souhrn, *Upravit v editoru* a *Smazat* (`ui/item/FurniturePartInfo.tsx`), z nástroje Předmět zmizelo;
  3. patří kusu: kopie, posun, smazání, knihovna i výpis (`item/furniture-part.ts`);
  4. sedák a opěrák patří sestavě, volné skříně program nabídne spojit (`interaction/gap-join.ts`);
  5. panel na stěnu = stěna za kusem, hostitel `behind` (`item/behind-face.ts`), samostatný na stěně jen přes AI;
  6. díly z knihovny se dávají na desku v editoru kusu; ostatní předměty zůstaly nástroji Předmět.
- **Jeden výpočet pro všechny pohledy:** jádro `item/face-spot.ts` (místo pod kurzorem), `face-snap.ts` (přichycení),
  `gap-spot.ts` (mezery v řadě); web `session/item-place-tool.ts` (co je v ruce), `interaction/item-placer.ts` (náhled,
  klávesy, zápis), `interaction/item-drag.ts` (tah hotového kusu), `ui/item-place/` (pole a obrázky společné pro menu).
- **Díly z AI:** knihovna s filtrem a obrázky, *Nechat AI vymodelovat…* složí zadání k vložení do připojené AI a hotový díl
  se sám ukáže. Příkazy jsou dosavadní, přibyl parametr `materials` u `item.place` a `item.update` (potah jednoho kusu).
- Ukázka `?ukazka=calouneny-panel` (dva moduly, mezera, rozeta a noha v knihovně dílů).

## Etapa 3 (26. 12. 2026): klik na desku – čalounění, doplňky, výřez, podpěra; Nastavit desku

Ukázka `?ukazka=menu-desky`. Formát dat se nezměnil.

- **Jeden plán pro náhled i klik:** jádro `board-job/` (`planBoardJob`) vrátí těleso náhledu, míry od hran a příkaz, který klik
  spustí. Web: úkon `job` v `session/item-place-tool.ts`, míry `board-job-draft.ts`, zápis `interaction/board-placer.ts`,
  kresba `board-paint.ts`. Pohledy, přichycení a psaná čísla jsou společné s panelem z etapy 2.
- **Panel:** `targets-job.ts` (co vezme klik do ruky), `job-fields.tsx` (deska, strana, míry), `board-pages.tsx`,
  `set-board.tsx`, `set-fitting.tsx`, `set-soft.tsx`, `groups/soft.tsx`, `on-board.tsx`, `underside.tsx`.
- **Jádro nově:** `cabinet.setUnderside` (kolečka, nožky), parametr `x` u `cabinet.addAccessory`. Ostatní příkazy jsou dosavadní.
- **Rozvinutá deska** kreslí čárkovaně i výřezy a kování, které na ní už jsou; stránka Výřezy desky ji otevře sama.

### Dosavadní pole → nové místo

| Dosud | V novém panelu |
| --- | --- |
| Název, role, natočení, materiál včetně „podle role“ a „bez materiálu“, druh soklu | Nastavit desku › Název, role, natočení |
| Délka, šířka, tloušťka, x, y, z | Nastavit desku › Rozměry, Poloha (výška nově nad podlahou) |
| Odemknout, smazat | Nastavit desku dole a koš v hlavě; obnovit v Zámky a smazané díly |
| Usazení čela, strana závěsu, výplň a profil čela | Nastavit čelo |
| Mezera zdvojené desky, rozpětí police | Nastavit desku › Zdvojení, Na desce |
| Kování na dílci (seznam, přidání, úchyty zrcadla) | Nastavit desku › Na desce; přidání Doplňky |
| Výřezy (tvar, odstupy, šipky, míry, natočení), sifon, tvar z 2D kresby | Desky a tvary i Nastavit › Otvory a výřezy |
| Obrys v Editoru 2D, zpět na obdélník, profily hran | Nastavit desku › Tvar a hrany |
| Čalounění: vzor, pole, spára, rozteč, míry vzoru, pěna, odsazení, strana, materiály | Nastavit čalounění |
| Kování: strana, počet, rozteč, délka, výška, poloha, tvar konzole | Nastavit kování |
| Paleta dekorů s volbou Výběr / Čela / Role / Skříň | Nastavit desku › Dekory z knihovny |

## Etapa 4 (26. 12. 2026): nový kus obrázkem, stoly, lavice, pult, volná deska, židle

Ukázka `?ukazka=lavice-pult`. První kolo formát dat nemění, druhé (nohy stolu) ho mění společně s etapou 2 (175).

- **Přehled Nový kus nábytku** `cabinet-menu/new/` (stav `session/new-furniture.ts`, druhy `new-furniture-pieces.ts`,
  nástroj `interaction/tools/new-furniture-tool.ts`). Vkládá `cabinet.create`, `createFromTemplate`, `createTable`,
  `cabinetType.place` (nově i s mírami) nebo `item.place`. Nová šablona `sliding` (vestavěná s posuvnými dveřmi).
- **Druh kusu** (`menuKind` v `catalog.ts`): skříň, stůl, lavice, pult, deska, police – podle něj skupiny, zkratky
  a řádky Nastavit. Stůl `groups/table.tsx`, lavice, pult a kusy z dílců `kit-fields.tsx`, materiály `material.tsx`.
- **Židle, křeslo a předmět** vybraný v půdorysu: `cabinet-menu/item/ItemPanel.tsx`; dosavadní pole jsou celá na stránce
  Typ a šablona. Spotřebiče mají dál svůj info box.

### Druhé kolo: nohy stolu (připomínka uživatele 26. 12. 2026)

- **Výběr klikem** noh, lubů, sloupu, patky, vlastní podnože i lišt ve všech pohledech: jádro `cabinet/part-pick.ts`.
- **Data** v `table`: `insetSide`, `legRoll`, `railProfileId`, `railRoll` a `bars` (nohy a luby upravené zvlášť nebo přidané,
  poloha vázaná ke kraji nebo ose desky). Skládá `cabinet/table-bars.ts`, mění `table-bar-edit.ts` a `table-bar-add.ts`.
- **Příkazy** `cabinet.setTableLeg`, `cabinet.addTableLeg`; maže `cabinet.deleteProfilePart`. Dotaz `cabinet.table` › base.
- **Panel** `groups/table-leg.tsx`, stav a nástroj `session/cabinet-leg-tool.ts`, `cabinet-editor/leg-tool.ts`, tah
  `cabinet-editor/table-leg-drag.ts` (přichycení a míry počítá jádro `cabinet/table-leg-drag.ts`).
- Šikmé a kuželové nohy a noha z AI (etapa 7): noha má dráhu a záznam v `bars`, další pole se přidá tam.

### Kam se přestěhovala dosavadní nabídka (hlídá `new/new-panel.test.tsx`)

| Dosud | V novém přehledu |
| --- | --- |
| Paleta › Skříň, úvodní formulář | Skříně › Prázdný korpus (míry, desky, sokl, záda, police, dvířka předem) |
| Poslední míry; víc kusů za sebou | Pamatuje si je každý druh; *Vkládat dál* nebo Shift |
| Šablony skříní | Skříně |
| Šablony stolů | Stoly |
| Lavice, Pulty a desky | Sezení, pulty |
| Uložené skříně projektu | Sestavy › Moje atypy › Uložené v projektu, i hledáním; smazání na stránce kusu |
| Předmět, výběr šablony | Sezení, pulty › Židle; Sestavy › Předměty |
| Knihovna nábytku, Moje atypy | Sestavy › Moje atypy, *Otevřít okno Knihovna…*; 4 naposledy použité pod přehledem |

## Etapa 6 (26. 12. 2026): sestava, společné díly, pracovní deska, vestavby

Ukázka `?ukazka=linka`. Formát dat beze změny (175).

- **Panel sestavy** `cabinet-menu/assembly/`: `catalog.ts` (co kde je), `targets.ts` (co udělá klik), `*-pages.tsx` (Přidat),
  `set-*.tsx` (Nastavit), úzká paleta `AsmPalette.tsx`. Stav `session/assembly-menu.ts`, nástroje `session/assembly-tool.ts`
  (první a poslední kus, spotřebič do skříňky, výřez desky). Zapíná se v `AssemblyEditorWindowView.tsx`.
- **Nové příkazy:** `assembly.createRow` (linka, šatní stěna), `assembly.addCabinet`, `assembly.moveMember`,
  `assembly.setSize` (celek i jeden kus), `assembly.setMaterial`; `worktop.create` s `assembly: true` založí sestavu sama.
- **Rovné spoje desky** se vrátily: míra od levého konce, `worktop.update › joints`.
- **Jediná skříňka:** Vestavby › Pracovní deska v jejím editoru (`targets-worktop.ts`).

### Kam se přestěhoval dosavadní panel sestavy (hlídá `soupis.test.tsx`)

| Dosud | V novém panelu |
| --- | --- |
| Název sestavy | Nastavit › Označení a poloha |
| Seznam kusů (výběr i víc kusů, dvojklik, ×) | Kusy › Pořadí v řadě, zaškrtnutí nebo Ctrl / Shift; pole kusu pod ním |
| + Přidat kus, Přidat skříň do sestavy | Kusy › Skříň z půdorysu, i v liště na jeden klik |
| Sloučit s jinou | Kusy › Připojit sestavu |
| Společné díly, + Společný díl | Společné díly (i v liště): hned přes celou sestavu nebo výběr, volba *Od kusu do kusu* |
| Sokl všech kusů, výška, hlášky a Opravit | Sokl a nohy |
| Pracovní desky, vynechaná skříňka | Pracovní deska |
| Deska: tloušťka, přesahy, materiál, značka, název | Nastavit vybranou desku |
| Deska: spoj v rohu, rohy, výřezy | Spoj hned v Nastavit desku, Rohy, Výřezy; výřez má náhled a přichycení |
| Čalounění a díly | Čalounění |
| Detail kusu (vnitřek, posun) | Nastavit vybraný kus |
| Přihrádka: spotřebič, nika, čelo | Vestavby po výběru skříňky |
| Uložit atyp, Rozpustit, Výkres atypu, Legenda, 3D | Nastavit (hlava editoru zůstala beze změny) |

## Etapa 5 (26. 12. 2026): čela, vzhled, úchytky, tvary, sokl, lišty, materiály a výkres

Ukázka `?ukazka=menu-cela`. Formát dat beze změny (175). V soupisu už nic nečeká na etapu 5.

- **Vzhled čel a úchytky z jednoho místa:** `cabinet-menu/look.ts` (na která čela změna působí) a `groups/look.tsx`,
  `handles.tsx` (obsah); stejné tělo má skříň i sestava (`assembly/look-pages.tsx`). Rozsah *Použít na* `session/look-scope.ts`.
- **Nové příkazy:** `cabinet.setFrontLook` (čelo, skříň i sestava naráz), `cabinet.setDrawerHeight` (mm, součet sedí),
  `cabinet.createDrawingSheet` (výkres skříně na list). Rozšířené: `setPlinth setback`, `setUnderside front / rear / side`,
  `setRails template`, `setViewChains cabinetId`, `frontStyle.delete detach`; dotaz `cabinet.spaces` › drawerFaces.
- **Stránky:** `groups/` plinth, underside, strips, profile-around, profile-path, bent, slats, sliding, front-fields;
  `set-rail.tsx`, `set-materials.tsx`, `set-drawing.tsx`. Obarvit klikáním `session/cabinet-paint-tool.ts`.

### Celý starý panel a paleta → nové menu (připravenost k zapnutí)

Prošel jsem starý panel, vlastnosti výběru, paletu a editor sestavy. Žádný příkaz není jen ve starém panelu. Stůl, předmět
a sestavu popisují tabulky u etap 4 a 6, vybranou desku tabulka u etapy 3.

| Dosud | V novém menu |
| --- | --- |
| **Skříň:** Rozměry | Nastavit nahoře (bez šikmého obrázku, kus je vidět v kresbě) |
| Vnitřek: přihrádek vedle sebe, police, tyč, příčka, sloučit | Vnitřek (*Víc naráz*, *Srovnat*, *Sloučit*); počet polic v Nastavit přihrádku |
| Upřesnit: světlost, rovnoměrná, délka zásuvek, tyče, spotřebič | Nastavit přihrádku; Čela; Vestavby |
| Čela: šest druhů, počet zásuvek, posuvné dveře | Čela; Posuvné dveře |
| Jak dvířka kryjí bok; styl a jeho úprava; prosklení | Vzhled čel (prosklení = styl Se sklem nebo Celoskleněné) |
| Úchytka, její poloha a odstupy | Úchytky |
| Čela nezávisle, velikost, rozdělit, sloučit, hlášky | Čela; Nastavit čelo |
| Sokl: druh, výška, nožky (vše z „Upřesnit“), Opravit | Sokl a nohy; hlášky nahoře v panelu |
| Dolištování, Dotáhnout | Lišty a šikmina |
| Podrobnosti: šikmina, poloha, označení | Lišty a šikmina; Nastavit › Označení a poloha |
| Podrobnosti: lišty z profilu, ohýbané desky, lamely | Lišty, Sokl (kolem korpusu); Desky a tvary |
| Podrobnosti: kování (součet) | Nastavit › Výpisy › Kování |
| Materiály, tloušťky, hrany, paleta dekorů s cílem | Nastavit › Materiály, *Dekory z knihovny*, *Obarvit klikáním* |
| Šablona, Změnit slovy, uložit atyp, legenda, 3D | Šablony a atypy; Nastavit |
| Tyč: druh, výšky, profil | Nastavit tyč |
| Nožka | Nastavit nožky (stejná pole jako Sokl a nohy) |
| Paleta: klik přidá jednu a srovná řadu, Shift + klik ubere | totéž na obrázku i v paletě, i Ctrl a − (vráceno 27. 12. 2026) |
| Paleta: madlo dalším klikem mění rozteč | Úchytky › Míry, řada roztečí |
| Paleta: otvor, rozdělit, deska na ploše | Desky a tvary |
| Paleta: zdvojit, kóta, obnovit kóty, zámek, smazat | Desky a tvary; Nastavit › Kóty a výkres; zámek a koš u dílce |
| **Lavice, pult:** skupiny skříně | tytéž skupiny, navíc míry sedu a pultu nahoře v Nastavit |
| **Volná deska, police:** skupiny skříně psaly „nemá korpus“ | jen skupiny, které na desku jdou |

## Etapa 7 – jádro (26. 12. 2026): výklop, LED, nohy z AI, šikmé nohy, úchytka

Formát dat 176, ukázka `?ukazka=vyklopy-nohy`.

- **Dvířka:** `hinge` má i `top` a `bottom` (`cabinet/flap.ts` pohyb a značky, `flap-clash.ts` náraz při otevírání).
- **LED:** druh kování `led` (`cabinet/led.ts`), pole `side`, `edge`, `offset`, `ends`, `recessed`; délka se neukládá.
- **Nohy a podnož mimo stůl:** uložení šablony `leg`, kování `foot` s typem a `base` (`cabinet/custom-feet.ts`);
  `cabinet.setUnderside` s `part` a odstupy `front`, `rear`, `side` (u tvaru z AI ke kraji tvaru), celá sestava `assembly.setUnderside`.
- **Nohy stolu:** `legTilt`, `legTip`, `legTypeId`, u jedné nohy `tilt`, `tip`, `typeId` (`cabinet/table-leg-shape.ts`);
  `cabinet.setTableLeg` s `tilt`, `tip`, `part`. Dílec šikmé nohy má `level` (vodorovné konce) a `taper`.
- **Vzory knihovny:** `turned-leg` kuželová noha, `hairpin-leg` vlásenková noha, `sled-base` ližiny.
- **Úchytka z AI:** rotace, trubka, přechod i odečítání; zákaz ve `furniture-part.ts` zmizel.

### Ovládání v panelu

- **Čela:** cíle `vyklop`, `sklop` v `targets-fronts.ts`; závěs nahoře a dole i v *Nastavit*, u desky a ve starém panelu.
- **LED:** úkon `fitting: 'led'` v `board-job/plan.ts`, míry `set-fitting.tsx › Led`.
- **Nohy pod dnem:** `feet.ts` jeden popis pro skříň i sestavu, stránka `groups/underside.tsx`; `stand.ts` dá nohu
  a podnož z knihovny dílů rovnou na místo. Kusy sestavy na podlaze `furniture-assembly/standing.ts`.
- **Noha stolu:** `groups/leg-shape.tsx`, dnešní hodnoty čte `legShapeOf`. Testy `etapa7.test.tsx`, `nabytek-menu-vyklopy.spec.ts`.

### Jak přidat další etapu

1. Funkce už v katalogu je; dokud nemá cíl, panel ji neukáže. Přidej cíl do `targets-*.ts`.
2. Vlastní pole skupiny = nová stránka v `groups/` a jeden řádek v `GROUP_PAGES`.
3. V `soupis.test.tsx` vyměň `etapa(n)` za místo v panelu.

Čísla etap jsou podle nového pořadí (2 = umístění dílů a čalouněný panel, 3 = čalounění a doplňky, 4 = nový kus
a stoly).

## Rychlé skládání (pokyn uživatele 27. 12. 2026)

Předělání menu ztratilo skládání skříně klikáním na ikonu; vráceno a doplněno. Příkaz `cabinet.stepInside` (přidat / ubrat
jednu věc, více přihrádek naráz), jádro `cabinet/inside-row.ts` a `inside-step.ts`, panel `targets-step.ts`, `step-tile.tsx`,
paleta `ShortcutPalette.tsx`. Ukázka `?ukazka=rychle-skladani`, e2e `nabytek-rychle-skladani`. Formát dat beze změny.

| Obrázek | Klik | Ctrl / Shift + klik nebo − |
| --- | --- | --- |
| Příčka, Pevná police, Nastavitelná a Výsuvná police | +1, řada na stejné díly | −1, zbylé se srovnají |
| Šatní tyč, Dvě tyče, Výsuvná tyč | vloží | ubere |
| Zásuvky | +1 (z různých výšek jen srovná) | −1, poslední = bez čela |
| Dvířka | nasadí (pár obě křídla) | −1 křídlo |
| Rozdělit jen dvířka | +1 spára, stejné díly | −1 |
| Úchytka | na všechna čela výběru | ubere |
| Dotáhnout ke stěnám | všechny strany s mezerou | −1 lišta |

- **RS-1** Klik na obrázek vloží a nástroj nezapne: jinak by klik do kresby kvůli výběru jiné přihrádky vložil další desku.
  Přesné místo má zaměřovač v rohu obrázku.
- **RS-2** Výběr se vložením nemění, další klik tak pokračuje v téže řadě. Ve vybrané přihrádce se dělí jen ona, sousedy stojí.
  Bez výběru platí celá skříň; je-li dělená na sloupce, pevná police přibude v každém.
- **RS-3** Nová přihrádka převezme obsah, mají-li všechny v řadě stejný, jinak je prázdná. Ubírá se nejdřív prázdná.
- **RS-4** Ubrání nikdy nesáhne na nadřazenou řadu; na nule program řekne, že není co ubrat.
- **RS-5** Příčka nebo police jen posunutá se srovná. Se zámkem nebo ručně změněným tvarem ji klik odmítne s vysvětlením.
- **RS-7** Zrušená pevná police nebo spára v čele sečte police, zásuvky a tyče obou přihrádek. Ubraný sloupec odnese svůj obsah.
- **RS-6** V úzké paletě je − jen u naposled použité ikony. Po vložení dovnitř se kresba ukáže bez dvířek.

## Návrat zkratek skříně (pokyn uživatele 27. 12. 2026: „staré by neměly mizet“)

Co zmizelo s `0206daf8e`. Testy `navrat-skrin.test.tsx`, e2e `nabytek-navrat-skrin`. Formát beze změny.

| Věc | Před návratem | Teď: klik | Další klik, klávesy |
| --- | --- | --- | --- |
| Druh čela bez výběru | otevřel stránku, první přihrádka | celá skříň, 1 krok Zpět | zásuvky +1, Ctrl / Shift ubere |
| Sloučit s výběrem | nástroj, klik na přepážku | víc přihrádek: jen vybrané; jedna: celé dělení; příčka: přes ni | bez výběru nástroj |
| Srovnat s výběrem | jen první vybraná | všechny vybrané řady | – |
| Lišta vlevo, vpravo, nahoře | vždy 50 mm | podle mezery, hláška; bez souseda 50 mm | odebere |
| Dekor dílce | Nastavit › rozbalit › vzorek | vzorek v patce panelu | – |
| Háčky, lišta, zrcadlo, polička na desce | do ruky | hned; do ruky zaměřovačem | další řada háčků pod první |
| Zámek, Obnovit kóty | Nastavit, dole | rychlá lišta | zámek odemkne |
| Madlo | stránka Úchytky, řada roztečí | rychlá lišta i obrázek | další rozteč, Ctrl / Shift ubere |
| Druhy čel u přihrádky | skupina Čela | rovnou v nabídce | – |
| Změnit slovy s výběrem | jen bez výběru | rychlá lišta, AI ví, co je vybrané | zavře |

- **NS-1** Krokovač „Přihrádek vedle sebe“ je týž úkon jako Příčka s počtem a −; ta navíc nezahodí různý obsah.
- **NS-2** Čela si už sama přihrádku nevybírají (mění bod 7 níže); Vestavby ano.
- **NS-3** Doplněk jde dovnitř kusu na střed délky: háčky a lišta ve třech čtvrtinách výšky, zrcadlo uprostřed, polička
  300 mm pod horní hranou. Stranu změní *Nastavit*.
- **NS-4** Stojí-li skříň u souseda bez mezery, lišta se nevloží a program to řekne.
- **NS-5** Souhrny hodnot u skupin nejsou: dlaždice schválené makety mají jen název.
- **NS-7** Přidat a zase ubrat vrátí přihrádku, jak byla: levá a pravá dvířka vedle sebe dají po zrušení příčky pár,
  police, zásuvky a tyče nad sebou se sečtou. Platí pro −, Ctrl + klik i Sloučit. Klik na Pevnou polici proto už
  nenahradí jednu nastavitelnou (vložení na přesné místo ano). Poměry výšek zásuvek se po rozdělení nevrátí.
- **NS-8** Kóty pod skříní v editoru ukazují i příčky uvnitř polí (dřív nikdy, od R7 A jen hlavní sloupce); u přihrádek
  nad sebou podle té s nejvíc sloupci. Výkresů kusů se to netýká, mají vlastní kóty.
- **NS-9** Hlava panelu a rychlá lišta mají stálou výšku, dlaždice pod kurzorem se nehnou. Dlouhý název se zkrátí,
  celý je v bublině; zámek je ikona a dekor vybraného dílce je v patce panelu.
- **NS-10** Druh pantu (připomínka uživatele 2026-12-27) je pod dvířky v Čelech, dál ve Vzhledu čel a nově v Nastavit
  u přihrádky s čelem i se stranou pantu. V Čelech zůstane i bez dvířek, aby dlaždice neuskočily; klik pak řekne proč ne.
  Hledání zná názvy ze staré palety a najde i řádky záložky Nastavit (zámky, kóty).
- **NS-11** Delete (koš) příčky nebo pevné police přihrádky sloučí. Dřív zmizela jen deska a dělení zůstalo: byl to
  důsledek trvalého mazání dílců (STAV-nabytek 68), ne volba. Dělení bez desky má teď vlastní tlačítko *Odebrat jen
  desku*, pro AI `keepSpaces`. Stojí-li police po obou stranách příčky, program sloučení odmítne a volbu nabídne.
- **NS-6** Rozdělit jen dvířka bez výběru dál chce vybrat čelo (spára ve všech čelech by byla spíš omyl).

## Rozhodl Code (k potvrzení)

1. **Police sedne na výšku kliknutí** (střed desky), ostatní ručně umístěné zůstanou stát. Rovnoměrně je rozmístí
   *Srovnat police* v Nastavit přihrádky.
2. **Příčka přesně uprostřed** přihrádky = rovnoměrné dělení (drží půlky i po změně skříně), jinde pevná míra.
3. **Příčka pod polici** visí pod nejbližší deskou nad kliknutím, výchozí výška 400 mm.
4. **Dvě tyče:** horní 60 mm pod deskou, spodní v půlce výšky.
5. **Deska k příčce** rozdělí přilehlou přihrádku (je to pevná police). U ruční desky vznikne samostatný dílec.
6. **Sloučit** ruší jen kliknutou přepážku, obsah má první přihrádka. Je-li jedna z obou dělená napříč, její desky
   se natáhnou přes celou šířku; jsou-li dělené obě, nebo stojí-li v zaniklé spotřebič, program odmítne a řekne proč.
   **Police posazená do výšky** drží jen výšku: šířku a hloubku má podle přihrádky a s ubráním polic zmizí. Platí i
   v dnešním panelu (dřív ručně posunutá police zůstala ve staré šířce a procházela příčkou).
7. **Skupina, která nastavuje jednu přihrádku** (Čela, Vzhled, Úchytky, Vestavby), si bez výběru vezme první; šipka
   zpět ten výběr zase zruší.
8. **Esc:** nástroj → stránka → výběr.
9. **Do vnitřku se vkládá v pohledu Čelo**; zapnutí nástroje na něj samo přepne.
10. **Zdvojit příčku** zdvojí všechny příčky téže řady: model drží zdvojení u celého dělení (formát dat se v etapě
    neměnil). Zdvojit jen jednu by chtělo změnu formátu.
11. **Vzory čalounění a doplňky bez vybrané desky** šly do etapy 3 jen s vybranou deskou; teď stačí klik na desku.

Etapa 2:

- **E2-1 Díl položený rukou smí na kteroukoli desku**, i úchytka a konzole, které si jinak drží čelo a police (mění J6 2,
  platí i pro nástroj Předmět nad pracovní deskou a pro AI, tedy i bez přepínače).
  Na vodorovné desce leží zády na desce.
- **E2-2 Panel se měří ke krajům, díl ke svému středu** (podle makety). Panel i díl drží uvnitř desky; s klávesou Alt
  se nepřichytí a smí přesahovat.
- **E2-3 Rozvinutá deska** se ukáže, když je deska vybraná v panelu nebo když kus není z pohledu vidět zepředu. Klik na
  malý pohled ji schová. Ve 3D se jen umisťuje a přesouvá tlačítkem *Přesunout jinam*, tah myší je ve 2D.
- **E2-4 Souměrně podle osy** je přepínač: druhý klik zrcadlový kus zase smaže.
- **E2-5 Čísla z klávesnice** jsou vzdálenost zleva, po Tab shora; v mezeře výška sedu. Nový sedák má 420 mm,
  opěrák naváže na sedák.
- **E2-6 Panel na stěně za kusem** se měří od levého kraje kusu a od podlahy, výška pole je výška stěny (bez stěny
  2 600 mm). Jde s kusem i tam, kde stěna není.
- **E2-7 Potah** mění jen vybraný panel (program mu založí vlastní typ).
- **E2-8 „Vymodelovat“** zatím jen zkopíruje zadání pro AI připojenou k programu. AI v okně programu umí jen schodiště
  a potřebuje vlastní klíč, takže tlačítko by nic neudělalo. Skicu přiloží uživatel v okně AI.
- **E2-9 Smazání kusu** smaže jeho panely i vlastní díly (hláška to řekne), sedák mezi skříněmi až s oběma. Průchodka
  a blok zásuvek zůstanou volně jako dosud.
- **E2-10 Spojení kolem mezery:** volné skříně založí novou sestavu, volná se přidá k sestavě druhé, dvě sestavy se
  sloučí. Spojení i vložení je jeden krok Zpět.
- **E2-11 Panel celý uvnitř skříně** (na příčce) se v pohledech na sestavu nekreslí; vybereš ho v seznamu nebo ve 3D.

Etapa 3:

- **E3-1 Vybraná deska a vzor nebo konzole:** použije se hned na ní. Háčky, lišta, zrcadlo, polička a výřez potřebují místo, proto se
  deska rozvine a čeká na klik.
- **E3-2 Přesah hrany** z makety je *Odsazení od hran* (od nuly výš); přesah přes desku jádro neumí.
- **E3-3 Druhé čalounění na téže straně** program odmítne a řekne proč; vzor se mění v Nastavit. Nové má pěnu 40 mm.
- **E3-4 Podpěra** jde jen pod vodorovnou desku, stojí u její zadní hrany a má tloušťku a materiál korpusu. Níž než na podlahu nejde.
- **E3-5 Kolečka a viditelné nožky** nahradí sokl a celková výška zůstane. Police, ruční díly, výřezy, háčky a panely zůstanou nad
  podlahou, kde byly. Skříň na společném soklu sestavy je nedostane, program řekne proč.
- **E3-6 Výřez smí přes hranu** (zářez), jeho střed ale musí ležet na desce.
- **E3-7 Vlastní obrys, profil hrany a výřez podle předmětu** dál chtějí vybranou desku: nemají místo, na které by se klikalo.
- **E3-8 Výška desky** v Nastavit je nad podlahou, ne od spodku korpusu (liší se jen u kusů na kolečkách a závěsných).
- **E3-9 Vnější a vnitřní strana boku** se pozná podle boků skříně; polička nebo zrcadlo zvenku už názvy nezmění.

Rychlejší ovládání (průchod nábytkem 27. 12. 2026):

- **R-1 LED jen do přihrádky:** pásek vede ve výchozím stavu jen v kliknuté přihrádce, protože tak se osazuje nejčastěji.
  *Celá deska* a *Do všech přihrádek* jsou v panelu nástroje. Starší pásky zůstaly přes celou desku. Data se neměnila:
  přihrádku určuje bod na desce, takže po posunu příčky pásek drží přihrádku, ve které ten bod leží.
- **R-2 Kontejner ke stolu:** 420 × 560, výška 600 včetně koleček, tři zásuvky (horní nízká), v záložce Stoly.
- **R-3 Výkres obkladu za linkou:** jen když všechny spodní skříňky stojí zády k témuž líci stěny místnosti (do 600 mm).
- **R-4 Dlaždice pod hláškou:** objeví-li se hláška, stránka panelu se posune jen o kus, o který by kliknutou dlaždici zakryla.
- **R-5 Kopie celé sestavy** vezme i pracovní desku, věci na ní, spotřebiče v přihrádkách a digestoř nad ní. Kopie jediné
  skříňky desku ani spotřebič dál nebere.
- **R-6 Kóty vybrané přihrádky** jsou dočasné: jen u jediné vybrané přihrádky, v čele šířka a výška, v řezu výška. Trvalé
  kóty přihrádek se nevracejí. Směr, ve kterém skříň není dělená, je šedý údaj; mění ho rozměr skříně.
- **R-7 Dílec ve varování:** najetí na označení (d8) ho v kresbě zvýrazní silnějším obrysem, klik vybere; druhý klik výběr nezruší.
- **R-8 Výkres kusu** má v hlavě i editor jednoho kusu. Sdílený kus knihovny ho nemá, protože v projektu nestojí.
- **R-9 Úzké okno:** název velkého pohledu zůstane celý; když by se nevešel, tlačítka v hlavě ukážou jen ikonu s popiskem.

Etapa 4:

12. **Zaoblené rohy a ovál** jsou tvar desky s polem Poloměr, ne kresba v Editoru 2D. Ovál v maketě není, jádro ho umí.
13. **Odsazení podnože** má od druhého kola dvě čísla, *Od konců* a *Od boků*; kulatá deska jedno od kraje.
14. **Centrální noha** má místo odsazení průměr patky; vlastní podnož jen počet, protože se roztáhne sama.
15. **Šablony skříní** se nabízejí jen u běžné skříně; lavici nebo stůl by šablona přepsala na skříň.
16. **Záložka editoru** píše jméno kusu („Stůl T1“), ne vždy „Skříň“ (jen s přepínačem).
17. **Kuchyňská linka a Šatní stěna** se v přehledu neukazují, dokud je nepostaví etapa 6.
18. **Atyp z Moje atypy** se vkládá v uložených mírách; mění se až v editoru.
19. **Materiál židle** patří typu, změní tedy všechny židle téhož typu (jako dnes, panel to u řádku píše). Jen jeden kus:
    *Duplikovat typ*. Stejně materiál vlastní podnože u stolů, které ji sdílejí.
20. **Šablona s posuvnými dveřmi** přibyla i do dosavadní nabídky bez přepínače (seznam šablon je společný).

21. **Úprava jedné nohy ji nezamyká.** Uloží se jako odchylka od pravidla, takže jde dál s rozměry stolu. Zamčená zůstane jen
    noha, kterou AI změnila obecným příkazem na dílce: úprava všech ji nechá být, *Vrátit automatickou* ji odemkne.
22. **Profil všech nohou nechá luby** v dosavadním profilu a naopak. Profil v Podnoži mění nohy i luby naráz.
23. **Přidaná noha** drží osu stolu nebo řadu rohových noh, jinak mezeru ke kraji či ose. S *Všechny nohy* se mimo řadu
    posune jen ona, protože nemá protějšek.
24. **Noha pod lubem** končí pod ním; rohová jde až pod desku. **Přidaný lub** končí na líci nohy nebo obvodového lubu.
25. **Obvodový lub se netáhne**, jde s nohama. Je-li jedna noha posunutá, vede k ní šikmo.
26. **Jiný druh podnože** přidané a upravené nohy zahodí; mezi rámem a čtyřmi nohami zůstanou nohy a zmizí luby.
27. **Druhy podnože** jsou u stolu rovnou nahoře v záložce Přidat, nad skupinami (maketa je má až ve skupině).
28. **Do knihovny profilů** přibyl dřevěný hranol 60 × 60 a 80 × 80; dřevěná noha tam chyběla.

29. **Klik na nohy, luby a lišty** v kresbě platí i bez přepínače: je to oprava chyby v jádře, starý panel dílec ukáže.

Spojení etap 2 a 4:

- **S-1 Panel a díly patří editoru i v přehledu Nový kus:** čalouněný panel a vlastní kování v něm nejsou, vybraný panel má
  v projektu souhrn, ne panel předmětu.
- **S-2 Noha a panel přes sebe:** klik i tah vezme to, co je blíž k pozorovateli. Vybraná noha se táhne i pod panelem.
- **S-3 Panel na očalouněné desce leží na pěně** (lavice má pěnu hned po vložení); bez pěny se vrátí na desku.
- **S-4 Díly z AI** nabízejí lavice, pult, volná deska a police stejné jako skříň. Šipka zpět z *Předmět na desku* vede
  do Doplňků desky všude, kde ta skupina je.

Etapa 6:

- **E6-1 Výchozí linka:** moduly 600, druhá skříňka pod dřez, horní skříňky, sokl zapuštěný, deska ve výšce 900. Hloubka
  skříněk 560 (maketa má 600): běžná hloubka korpusu, s přesahem má deska 580. Šatní stěna: skříně kolem 1 000 mm, výška 2 200.
- **E6-2 Rozměry celku:** délku dostane poslední skříňka, hloubka drží záda, výška je výška pracovní desky. Linka do L se
  jedním číslem neprodlouží. Šířka jednoho kusu posune kusy vpravo i s deskou.
- **E6-3 Posunout v řadě** vymění kus se sousedem; konce řady a deska stojí. Nová skříňka převezme výšku, hloubku a sokl
  od souseda a kusy za ní odsune.
- **E6-4 Společný díl:** jsou-li kusy vybrané, vznikne hned; jinak první a poslední klikem, nebo *Přes celou řadu*. Krycímu
  boku stačí jeden klik.
- **E6-5 Spotřebič** bez vybrané skříňky je nástroj: klik na skříňku ho osadí. Bez vybrané přihrádky jde do té, která sedí.
  Nevejde-li se, vloží se a panel řekne proč (jako dnes).
- **E6-6 Roh desky má jen poloměr.** Zkosení jádro neumí a chtělo by změnu formátu dat.
- **E6-7 Nový spoj v řadě** přijde do půlky nejdelšího kusu desky, míra se přepíše.
- **E6-8 Digestoř** stojí sama (není svázaná s varnou deskou) a v kresbě se nevybírá; výšku nad deskou a smazání má
  ve Vestavbách. Narazí-li do horní skříňky, panel to řekne a nabídne ji smazat.
- **E6-9** Neplatí, skutečný obsah dala etapa 5 (E5-9).
- **E6-10 Materiály sestavy** platí pro všechny kusy najednou; jiný dekor jednoho kusu se nastaví v jeho editoru.
- **E6-11** Bod 17 už neplatí: Kuchyňská linka a Šatní stěna v přehledu jsou.

Etapa 5:

- **E5-1 Výkres samotné skříně a Kóty po dílcích v panelu nejsou**, zrušil je uživatel (`docs/STAV-nabytek.md` bod 82,
  `docs/kontrola-menu.md` 5 bod 2). Příkazy `cabinet.createDrawingSheet` a `cabinet.setViewChains` zůstávají pro AI,
  *Výkres atypu sestavy* zůstává v editoru sestavy. **2026-12-26:** oba výkresy nahrazuje *Výkres kusu*
  (`docs/STAV-vykres-kusu.md`, k potvrzení).
- **E5-2 Použít na:** bez výběru *Všechna čela*, s vybraným čelem *Jen vybrané*. Ruční volba platí do změny výběru.
- **E5-3 Výška zásuvky:** zbytek vezme spodní, u spodní si ho rozdělí ostatní. Pod 80 mm program odmítne.
- **E5-4 Vypnutí nezávislých čel** se neptá, hláška připomene Zpět.
- **E5-5 Ohyb jen části hrany** se zadává v mm od rohu, ne poměrem.
- **E5-6 Lišta** zapne 50 mm, druhý klik ji odebere. Profilovaný sokl a římsa: druhý klik profil jen vybere.
- **E5-7 Obarvit klikáním** drží dekor v ruce, dokud ho Esc nebo odchod ze stránky neodloží.
- **E5-8 Jen ke čtení** je spára čel 3 mm a délka výsuvné tyče (program je počítá). Povrch tyče, materiál kování a zapuštění
  výplně data nemají, proto v menu nejsou; chtěly by změnu formátu.
- **E5-9 Sestava:** vzhled a úchytky bez výběru mění celou sestavu, vybrané kusy jen sebe. Díl z AI se položí na kterýkoli kus;
  u vybraného dílu *Vyměnit* jen jeho, nebo všechny stejné.
- **E5-10 Prosklení bez stylu** (starší skříně) zůstává upravit, nové jde jen stylem.
- **E5-11 Opakovaný klik:** *Zásuvky různé* nechá výšky zapsané v mm být. *Nový styl* potřebuje čela s jedním stylem.

Zapnutí:

- **Z-1** Vybraná přihrádka nabízí i *Vzhled čel* a *Úchytky*, aby po vložení dvířek nebylo nutné výběr rušit.
- **Z-2** Tyč bere i další profily projektu (*Profily v projektu*), jako dřív výběr profilu.
- **Z-3** Rozepsané číslo se zapíše i při kliku do kresby na jinou věc; dřív se ztratilo.
- **Z-5** Osazení do desky je u vybraného umyvadla první a u nového předmětu hned pod mírami (`STAV-predmet.md` 14).
- **Z-4** Dvojklik na kus v seznamu sestavy ho otevře, i když první klik přepne na Nastavit.
- **Z-6** Police se stejným rozpětím mají nahoře v panelu jednu hlášku („Police d7, d8: rozpětí…“), dřív jich čtyři
  zabraly půl panelu. *Uložit do knihovny…* v hlavě editoru je běžné tlačítko.

Etapa 7 (potvrzeno se schválením etapy 26. 12. 2026):

- **E7-1 Značka výklopu:** čáry vedou z rohů u závěsů a vrchol je u úchytky, stejně jako u dvířek s pantem na boku
  (pokyn uživatele 11. 12. 2026). Zadání etapy psalo vrchol u pantů; to je zvyk některých jiných zemí a kresba by si
  odporovala. Půdorys: čárkovaný obrys otevřeného křídla jako u sklopného okna, řez: dráha otevření.
- **E7-2 Výklop** se otevře o 90° a horní hranou zůstane ve výšce skříňky. Závěsů 2 až 5 podle šířky, k tomu jedna sada
  výklopného kování (dole pár vzpěr). Druh kování (zdvih, skládací výklop) se nerozlišuje.
- **E7-3 LED** je pod policí 25 mm od přední hrany (praxe: 20 až 30 mm, aby svítil na obsah a nebyl vidět), profil
  17 × 8 mm, od konců 20 mm. Zapuštěný má vidět jen lem 1 mm; drážka se do desky nefrézuje.
- **E7-4 Noha z AI** se kreslí jako levá přední, pravé a zadní jsou zrcadla. Výška kusu stojí: šablona s pevnou výškou
  změní korpus skříně, u stolu se odmítne s vysvětlením.
- **E7-5 Šikmá noha stolu:** pata stojí na zadaném místě, vršek jde ke středu stolu po úhlopříčce; noha tak nečouhá z desky.
  Šířka u podlahy se zadává v mm. Luby jdou k posunutým vrškům.
- **E7-6 Sestava na nohách** smaže společný sokl ve stejném kroku Zpět; vrátí ho *Společné díly › Sokl*.
- **E7-7 Náraz otevřeného křídla** se hlídá jen u výklopu a sklopných dvířek, proti kusům a stěnám.
- **E7-8 LED na boku zepředu** přijde dovnitř skříně; vnější stranu jde zvolit v *Nastavit*.
- **E7-9 Dvě podnože na koncích,** které se vedle sebe nevejdou, dostanou každá třetinu délky dna.
- **E7-10 Sokl po nohách:** v sestavě klik na sokl nohy odebere a sokl vrátí, vše jeden krok Zpět. Noha z knihovny dílů
  přijde v sestavě pod všechny kusy, s jedním vybraným kusem jen pod něj.
- **E7-11 Šikmá a kuželová** jedním klikem: sklon 8° a dole 60 % šířky profilu, obojí jde přepsat.
- **E7-12 Posuvné dveře → jiný druh čela** (nález uživatele 26. 12.): volba je sundá i příkazem *cabinet.setSpace* /
  *setFront*, ostatní přihrádky mají zpět svá čela; zásuvky zůstanou uvnitř. S vybraným křídlem platí pro přihrádku za ním.
- **E7-13 Vlastní úchytka v Čele** se kreslí skutečným obrysem (soustružený knoflík = kruh), pohled a výkres ho měly už dřív.

Průchod nábytkem 3 (27. 12. 2026):

- **P3-1 Hloubka drží záda**, stojí-li kus zády nejvýš 30 mm od stěny; dál od stěny drží čelo.
- **P3-2 Nástroje se chytají obálky nábytku:** rohy, středy hran, hrany a střed; roh stěny ve stejném místě má přednost.
  Od nábytku nevedou pomocné čáry prodloužení (bylo by jich moc). Spotřebič v přihrádce se nenabízí, zastoupí ho skříň.
- **P3-3 Oblý roh** převezme profil, jen když hladce navazuje na dvě rovné hrany se stejným profilem. Příkazem jde profil
  dát i na samotný oblouk; poloměr musí být větší než hloubka profilu.
- **P3-4 Čistá míra** je v poznámce výpisu, přířez ve sloupcích zůstává. Dílce se stejným přířezem a jinou čistou mírou
  mají vlastní řádek.
- **P3-5 Šikminu v náhledu** má jen okno Uložit do knihovny; dlaždice knihovny kreslí celý kus, protože se po vložení
  ořízne podle střechy v novém místě.
- **P3-6 Zaoblení rohů číslem** je poloměr v obrysu desky, formát dat se nemění. Poloměr, který se nevejde, program
  odmítne. Oblý roh jde s profilem sousedních hran, vlastní pole profilu má jen samostatný oblouk.
- **P3-7 Grafika a lamely:** na ploše s lamelami grafika leží na nich (podklad + tloušťka lamely); počítá se, neukládá.
- **P3-8 Seskupit a Vytvořit sestavu** zůstávají obě tlačítka: *Seskupit (N. sestava)* / *Seskupit do skupiny* a
  *Vytvořit sestavu rovnou*, pod každým věta s rozdílem.

## Maketa × program (1366 × 768)

| Stav makety | Program | Odchylka a důvod |
| --- | --- | --- |
| Hlava: obrázek, název, označení, koš, křížek, drobeček | shoda | obrázek podle obsahu kusu (skříň, komoda, regál, stůl) |
| Záložky Přidat / Nastavit | shoda | – |
| Přehled 12 skupin, úzký | shoda | dole je o ~70 px níž: program má navíc horní lištu a proužek přepínačů |
| Hledání | shoda | v široké podobě zůstává vidět (maketa ho tam nemá, jinak by nešlo hledat) |
| Vnitřek: Rozdělit, Police, Šatní tyče | shoda | – |
| Zapnutý nástroj: jméno, co dělá klik, Ukončit | shoda | Víc naráz má navíc volbu Příčky / Police (dnes umí obojí) |
| Vybraná přihrádka, příčka, police, bok | shoda | co ještě nemá jádro nebo etapu (LED, zásuvka v boku), se neukazuje |
| Všechno, co jde přidat | shoda | – |
| Nastavit celý kus | shoda | *Změnit slovy…* je hned pod rozměry (zadání etapy), ne pod řádky |
| Nastavit přihrádku | shoda | navíc *Rovnoměrná* a *Obsah* (počet polic, délka zásuvek), aby se neztratila dnešní pole |
| Široký panel: seznam vlevo, stránka vpravo | shoda | – |
| Úzká paleta zkratek | shoda | zkratka, která na vybranou věc nejde, je šedá |
| Nový kus: záložky, dlaždice druhů | shoda | navíc hledání (zadání); Kuchyňská linka a Šatní stěna od etapy 6 |
| Nový kus: vybraný druh, náhled, míry | shoda | výchozí míry podle šablon programu; Označení v rozbalovači, ať se neztratí |
| Nový kus: paleta vlevo | shoda | paleta programu je dvousloupcová |
| Stůl: přehled skupin, paleta zkratek | shoda | LED je šedá do etapy 7; nahoře navíc druhy podnože (bod 27) |
| Stůl: Deska stolu | shoda | navíc Ovál; u zaoblených rohů pole Poloměr |
| Stůl: Podnož | shoda | navíc Přidat nohu a luby; Trubka ohýbaná je jen příklad vlastního dílu, dlaždice přibude s ním |
| Stůl: Doplňky desky | shoda | navíc seznam vložených doplňků s × (dnešní pole) |
| Stůl: Nastavit | shoda | navíc Zámky a smazané díly (dnes je stůl má) |
| Stůl: Nastavit nohu a lub | podle stylu makety | maketa je nekreslí; přepínač, dlaždice a pole jako na ostatních stránkách, snímek [nohy-stolu.png](navrh-menu-nabytku/nohy-stolu.png) |
| Lavice, pult, volná deska, židle: Nastavit | podle stylu makety | maketa je nekreslí, stejné prvky jako u skříně a stolu |
| Čela, Vzhled, Úchytky, Vestavby, Sokl, Lišty | shoda | viz tabulky etap 5 a 6 |
| Šablony a atypy | shoda | – |

Etapa 2 (snímky `menu-nabytku-e2/` ve složce poznámek):

| Stav makety | Program | Odchylka a důvod |
| --- | --- | --- |
| Čalounění: Co čalounit, dvě dlaždice | shoda | – |
| Panel: karta nástroje, Na čem drží, Míry panelu, Vzor, Potah | shoda | navíc zaoblení rohů a hran a rozteč vzoru (zadání bod 1); Kus má volbu *ukážu myší* |
| Mezi skříně a na stěnu | shoda | sedák ze skříně v sestavě otevře editor sestavy; stěna je stěna za kusem (pokyn 26. 12.) |
| Čalounění v editoru sestavy | dlaždice, seznam s ×, pole nahoře | maketa editor sestavy nemá; použité jsou tytéž dlaždice a pole |
| Jiný tvar panelu od AI | shoda | – |
| Nastavit panel: Míry, Na čem drží, Od hran, Řada a mřížka, Otočení, Vyplnit, Vzhled | shoda | ve Vzhledu navíc zaoblení a rozteč |
| Rozvinutá deska s kótami a „přední hrana“ | shoda | kusy uvnitř skříně čárkovaně jen tam, kde se desky dotýkají |
| Sedák mezi skříněmi: všechna pole a poznámka | shoda | navíc *Mezera* mezi poli a *Přesunout do jiné mezery*; šířka 896 = mezera 900 bez vůle 2 mm na stranách |
| Opěrák | shoda | místo *Drží na Stěně / Zádech* je *Od zadní hrany* (drží ho skříně, stačí jedna míra) |
| Řada skříní s kótami | čelní pohled | maketa má šikmý pohled; čelní má stejné míry a jde do něj přesně kliknout |
| Díly z AI: filtr, dlaždice s druhem, poslední Nechat AI vymodelovat | shoda | vlastní díl je označený *vlastní*; dole *Spravovat díly…* (dnešní cesta) |
| Umístěný díl: Míry, Na čem drží, Poloha, Otočení, Počet, Materiál | shoda | míry jsou ty, které má šablona dílu; navíc výběr *Kus* (jiná skříň) |
| AI modeluje: K čemu díl bude, Popis, míry | shoda | místo *Přidat skicu* a *Vymodelovat* je *Zkopírovat zadání* (E2-8) |
| Zásuvka v boku, vlastní předmět na desku | shoda | – |

Etapa 3 (snímky vedle sebe `menu-nabytku-e3/vedle-*.png` ve složce poznámek):

| Stav makety | Program | Odchylka a důvod |
| --- | --- | --- |
| Čalounění › Celá deska: vzor, pak plocha | shoda | po kliku na vzor navíc *Na čem drží* (jinak nejde vybrat stranu, kterou pohled nevidí); Ušák nemá předlohu, vzniká jako vlastní vzor od AI |
| Nastavit čalounění: Vzor, Rozměry, Odsazení, Materiály | shoda | navíc spára mezi poli a *Další míry vzoru*, aby se neztratila dnešní pole |
| Desky a tvary: Přidat desku, Upravit desku | shoda | – |
| Náhled výřezu, háčků a podpěry | podle stylu makety | maketa ho nekreslí; stejný jako u čalouněného panelu |
| Nastavit desku: Rozměry, Poloha, Vzhled, Název a role, zámek | shoda | Poloha má tři míry; *Hrana vpředu* je řádek Tvar a hrany (profil má každá strana); navíc Na desce, Otvory a výřezy |
| Výřezy desky, Tvar a hrany | podle stylu makety | maketa je nekreslí |
| Doplňky: Na desku zespodu, Na čelo a bok | shoda | vybraná deska skryje, co na ni nejde; navíc konzole od AI |
| Nastavit háčky, lištu, konzoli | podle stylu makety | maketa je nekreslí; stejná pole jako dosud |
| Sokl a nohy: Kolečka, Viditelné nožky | shoda | vlastní řada *Pod dno místo soklu*; zbytek skupiny viz etapa 5 |

Etapa 6 (snímky `menu-nabytku-e6/` ve složce poznámek):

| Stav makety | Program | Odchylka a důvod |
| --- | --- | --- |
| Nový kus › Sestavy: linka, šatní stěna, atypy, předměty | shoda | – |
| Sestava: hlava, devět skupin, paleta zkratek | shoda | počítají se skutečné kusy včetně horních skříněk |
| Kusy: Přidat, Pořadí v řadě | shoda | v řádku × místo šipky (vyjmout, dnešní funkce); obrázek podle druhu skříňky, spotřebič v ní se nekreslí |
| Společné díly, Do mezery mezi kusy | shoda | – |
| Nastavit společný díl | shoda | navíc Řada, upozornění na délku a pole, která díl dnes má (pěna, vratky soklu, název) |
| Pracovní deska: Deska, Spoj, Přesahy | shoda | u rohu jen rádius (E6-6); nadpis *Spoj v rohu a v řadě* |
| Rohy, Spoje a Výřezy desky | podle stylu makety | maketa je nekreslí: půdorys desky, pole a dlaždice jako jinde |
| Vestavby: Do přihrádky, Pracovní deska a na ni | shoda | navíc seznam skříněk a vložených věcí s × |
| Nastavit sestavu: Rozměry, pět řádků, Změnit slovy, Rozpustit | shoda | hloubka je hloubka skříněk (E6-1) |
| Nastavit kus, novou skříňku, varnou desku, digestoř | podle stylu makety | maketa je nekreslí |

Etapa 5 (snímky vedle sebe `menu-nabytku-e5/vedle-*.png` ve složce poznámek):

| Co v maketě | Program | Důvod rozdílu |
| --- | --- | --- |
| Čela: dvířka, zásuvky stejné a různé, výplň, otevřená | shoda | – |
| Vzhled čel: styly, usazení, míry stylu | shoda, navíc *Použít na* | rozsah chce akceptační list; místo zapuštění tloušťka výplně |
| Úchytky: druh, kde na čele, odstup a rozteč | shoda, navíc *Vrátit výchozí místo* | starý panel to uměl; díly z AI se ukážou, až v projektu jsou |
| Posuvné dveře | shoda; křídla a koleje se ukážou po nasazení | klik na obrázek dveře rovnou nasadí |
| Tyč: profily, druh, poloha | shoda bez řádku Povrch | tyč povrch v datech nemá |
| Sokl a nohy | shoda | – |
| Lišty a šikmina | shoda | *Zaklopit* svítí, jen když šikmina je |
| Desky a tvary | shoda | – |
| Materiály: vzorek, název, Změnit; tloušťky; rozpětí polic | shoda bez Kování | Obarvit klikáním a Hrany jsou rovnou na stránce, ne za tlačítkem |
| Kóty a výkres | shoda, 3D jsou dvě dlaždice | celý kus a otevřená skříň |
| Sestava: vzhled, úchytky, díly z AI | shoda, navíc tlačítka kusů | výběr kusu bez kreslení |

Etapa 7 (snímky vedle sebe `menu-nabytku-e7/vedle-*.png` ve složce poznámek):

| Co v maketě | Program | Důvod rozdílu |
| --- | --- | --- |
| Čela: Výklop nahoru, Sklopná dvířka | shoda | – |
| Nastavit čelo: Druh se šesti obrázky | shoda, navíc Zásuvky různé, Pevná výplň, Otevřená, Integrovaná | od etapy 5, aby se neztratila dnešní pole |
| Doplňky: LED pásek | shoda | žlab a zásuvka pod desku jsou ve skříni od etapy 3 vynechané |
| Doplňky desky stolu: LED pásek | shoda | – |
| Nastavit LED | navíc | maketa stránku nemá; pole jako u ostatního kování |
| Sokl a nohy: Soustružené nohy, Podnož z AI | shoda, navíc *Další nohy a podnože* | vlastní díly z AI jinak nejde vybrat |
| Nožky: počet, řady, odstupy | Počet 4 / 6 (podnož 1 / 2) a odstupy od čela, zad a boku | řady určuje počet |
| Sestava: Sokl a nohy | nohy v druhé části stránky | nahoře zůstal sokl všech kusů z etapy 6 |
| Nastavit nohu (`nohy-stolu.png`) | shoda, navíc *Sklon a zúžení*, *Noha z AI* | slíbeno do etapy 7 |
