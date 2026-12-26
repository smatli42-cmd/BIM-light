# Stav: levý panel nábytku (menu nábytku)

Zadání `docs/maketa-menu-nabytku.md` (schváleno 26. 12. 2026), přepínač `?flags=nabytek-menu` (společný pro etapy 1–6),
ukázka `?ukazka=menu-nabytku&flags=nabytek-menu`, nápověda `docs/napoveda/prvky/nabytek-panel.md`.
Etapy 2 a 4 uživatel schválil 26. 12. 2026. Přepínač zůstává vypnutý a dosavadní panel platí do hotových etap 1 až 6.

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
- Ukázka `?ukazka=calouneny-panel&flags=nabytek-menu` (dva moduly, mezera, rozeta a noha v knihovně dílů).

## Etapa 4 (26. 12. 2026): nový kus obrázkem, stoly, lavice, pult, volná deska, židle

Ukázka `?ukazka=lavice-pult&flags=nabytek-menu`. První kolo formát dat nemění, druhé (nohy stolu) ho mění společně s etapou 2 (175).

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
| Paleta › Skříň, úvodní formulář | Skříně › Prázdný korpus (míry, desky, sokl, záda předem) |
| Šablony skříní | Skříně |
| Šablony stolů | Stoly |
| Lavice, Pulty a desky | Sezení, pulty |
| Uložené skříně projektu | Sestavy › Moje atypy › Uložené v projektu, i hledáním; smazání na stránce kusu |
| Předmět, výběr šablony | Sezení, pulty › Židle; Sestavy › Předměty |
| Knihovna nábytku, Moje atypy | Sestavy › Moje atypy, *Otevřít okno Knihovna…* |

### Jak přidat další etapu

1. Funkce už v katalogu je; dokud nemá cíl, panel ji neukáže. Přidej cíl do `targets-*.ts`.
2. Vlastní pole skupiny = nová stránka v `groups/` a jeden řádek v `GROUP_PAGES`.
3. V `soupis.test.tsx` vyměň `etapa(n)` za místo v panelu.

Čísla etap jsou podle nového pořadí (2 = umístění dílů a čalouněný panel, 3 = čalounění a doplňky, 4 = nový kus
a stoly). *Výkres atypu* a *Kóty skříní po dílcích* se podle `docs/kontrola-menu.md` 5 nevracejí.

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
11. **Vzory čalounění a doplňky bez vybrané desky** jen řeknou, co nejdřív kliknout (klik rovnou na desku přidá etapa 3).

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
| Úzká paleta zkratek | shoda | zkratka, která na vybranou věc nejde, je šedá; LED u stolu přidá etapa 7 |
| Nový kus: záložky, dlaždice druhů | shoda | navíc hledání (zadání); chybí Kuchyňská linka a Šatní stěna (etapa 6) |
| Nový kus: vybraný druh, náhled, míry | shoda | výchozí míry podle šablon programu; Označení v rozbalovači, ať se neztratí |
| Nový kus: paleta vlevo | shoda | paleta programu je dvousloupcová |
| Stůl: přehled skupin, paleta zkratek | shoda | LED je šedá do etapy 7; nahoře navíc druhy podnože (bod 27) |
| Stůl: Deska stolu | shoda | navíc Ovál; u zaoblených rohů pole Poloměr |
| Stůl: Podnož | shoda | navíc Přidat nohu a luby; Trubka ohýbaná je jen příklad vlastního dílu, dlaždice přibude s ním |
| Stůl: Doplňky desky | shoda | navíc seznam vložených doplňků s × (dnešní pole) |
| Stůl: Nastavit | shoda | navíc Zámky a smazané díly (dnes je stůl má) |
| Stůl: Nastavit nohu a lub | podle stylu makety | maketa je nekreslí; přepínač, dlaždice a pole jako na ostatních stránkách, snímek [nohy-stolu.png](navrh-menu-nabytku/nohy-stolu.png) |
| Lavice, pult, volná deska, židle: Nastavit | podle stylu makety | maketa je nekreslí, stejné prvky jako u skříně a stolu |
| Čela, Vzhled, Úchytky, Vestavby, Sokl, Lišty | dnešní pole v nové kostře | podobu z makety dostanou etapy 5 a 6 |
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
