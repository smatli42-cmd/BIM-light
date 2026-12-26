# Stav: levý panel nábytku (menu nábytku)

Zadání `docs/maketa-menu-nabytku.md` (schváleno 26. 12. 2026), přepínač `?flags=nabytek-menu` (společný pro etapy 1–6),
ukázka `?ukazka=menu-nabytku&flags=nabytek-menu`, nápověda `docs/napoveda/prvky/nabytek-panel.md`.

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
| Čela, Vzhled, Úchytky, Vestavby, Sokl, Lišty, stůl | dnešní pole v nové kostře | podobu z makety dostanou etapy 4, 5 a 6 |
| Šablony a atypy | rozcestník do dnešních míst | etapa 4 |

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
