# Stav: Obsah (seznamy Projekt a Pohledy)

Návrh a schválená maketa: `navrh-obsah.md` (Projekt A, Pohledy A). Ukázka `?ukazka=obsah-dlouhy` (vymyšlený dům: 4 podlaží, 14 kusů nábytku, 40 pohledů, 16 výkresů).

## Hotovo (27. 12. 2026)

- **OB1:** společný seznam a Projekt A. **OB2:** Pohledy A. Formát dat beze změny. Schváleno a zapnuto natrvalo
  27. 12. 2026, starý seznam je smazaný.
- **OB3 (formát dat 183):** složky pro všechny druhy pohledů, vlastní pořadí složek i pohledů, prázdná složka. Schváleno 27. 12. 2026.
  Složka je
  samostatný objekt projektu (`model.viewFolders`, `packages/core/src/view-folder/`): název, pořadí a seznam pohledů.
  Příkazy `viewFolder.create / update / delete / place`, dotaz `viewFolder.list`; myš i nabídka volají tytéž
  (`folder-drag.ts`, `folder-menu.ts`). Otisky kresby 11 ukázek se přepsaly jen kvůli posunutým pořadovým id,
  kresba je po zamaskování id shodná.
- Kód: `apps/web/src/ui/content-list/` (data `project-items.ts` a `view-items.ts`, paměť `list-state.ts`, nabídky
  `row-menu.ts`), info box `ui/infopanel/saved-view.tsx`, číslo výkresu u pohledu `packages/core/src/sheet/placed.ts`.
- AI: `sheet.list › views › sheets` = na kterých výkresech pohled leží. Ostatní volby nabídek už příkaz měly.
  Sbalení a dělení je stav okna, příkaz nemá.
- Rychlost na ukázce (vývojové sestavení, plně vytížený počítač): sbalení, hledání a přepnutí záložky do 100 ms.

## Zapnuto natrvalo (27. 12. 2026)

Na otázku „Schvaluješ nový Organizátor s hromadnými úpravami?“ uživatel odpověděl „Schvaluji“; viděl náhled
`nahledy/obsah-ob4` (`5106ba263`) i čtyři změny chování. Přepínače i starý kód jsou smazané.

- **OB4:** *Vybrat* i v Projektu, zaškrtnout jde každý řádek, kus i skupina; hromadné úpravy v patičce. Příkazy
  `organizer.addViews / placeViews / updateViews / removeViews / deleteViews` (`packages/core/src/commands/organizer/`),
  každý jeden krok Zpět; AI scénář v `ai/scenario-views.test.ts`.
- **OB5:** Organizátor má místo vlastních seznamů tytéž seznamy jako panel Obsah (`ui/sheet/Organizer.tsx`). Formát dat
  beze změny.

## Maketa × program

Snímky vedle sebe (300, 390, 520 px, okno 1366 × 768, světle a tmavě): `navrh-obsah/srovnani-projekt.png`,
`navrh-obsah/srovnani-pohledy.png`, nabídky složek (390 px) `navrh-obsah/srovnani-slozky.png`,
výběr řádků `navrh-obsah/srovnani-hromadne.png`, Organizátor (1600 a 1024 px) `navrh-obsah/srovnani-organizator.png`.

| Prvek makety | Program |
|---|---|
| Záložky, v 300 px menším písmem | shoda |
| Lišta: hledání, Sbalit, Dělit a filtrovat, Vybrat, + ; slova u ikon podle šířky | shoda |
| Skupina: šipka, název, počet, ⋯ nebo vlastní tlačítko; hlavička drží nahoře | shoda |
| Sbalená skupina se jménem otevřeného pohledu a tečkou | shoda |
| Podlaží s výškou | shoda, pořadí shora dolů jako dnes (v maketě zdola) |
| Kus: ikona, název, počet, „2×“; uvnitř bez jména kusu | shoda |
| Otevřený řádek: modrý podklad a proužek | shoda |
| Pohledy: název přes celou šířku, pod ním měřítko a výkres; od 520 px vpravo | shoda; navíc *otevřený*, ● úpravy, 🔒 |
| Složky | shoda: pořadí uživatele, všechny druhy, prázdná řekne *Prázdná složka.*, dole *Bez složky* s druhy |
| ⋯ složky: Přejmenovat, Posunout výš a níž, Zrušit složku | shoda |
| ⋯ pohledu: Přesunout do složky… | shoda pro všechny druhy; navíc *Posunout výš* a *níž* (cesta bez tažení) |
| Tažení: čára mezi řádky, rámeček složky | shoda; táhnout jde i víc vybraných řádků |
| Štítek filtru, „Nic takového tu není“, odkaz do druhé záložky | shoda |
| Nabídka ⋯ u řádku, kusu a složky | shoda; místo Duplikovat a Smazat má podlaží *Nastavení podlaží…* |
| Výběr více řádků dole | shoda (OB4): Projekt *Zařadit do Pohledů, Na výkres, Další*; Pohledy *Na výkres, Do složky, Měřítko, Další*; navíc *Odemknout*, *Přenést úpravy z „…“* a *Bez složky*, které program už měl |
| Patička s otevřeným pohledem | shoda |
| Organizátor: sloupce Projekt a Pohledy s hledáním, složkami a zaškrtávátky | shoda; navíc × v Pohledech a měřítko v Projektu (dnešní funkce) |
| Organizátor: klik na řádek | vybere jen ten řádek jako dnes, maketa přidává; přidat jde zaškrtávátkem |
| Organizátor: po umístění | výběr zůstane jako dnes, maketa ho zruší |
| Organizátor: Výkresy | dnešní strom s ⋯ a sbalováním složek, maketa má místo ⋯ ikonu listu |
| Organizátor: sloupec Export a + Složka… | v maketě nejsou, zůstaly; do šířky okna 1439 px je Export pod Výkresy. Pohledy jsou nejširší sloupec; měřítko a výkres mají vpravo od šířky sloupce 570 px, v užším pod názvem |
| Organizátor: velikost okna | celé okno programu (pokyn z 27. 12.), maketa má okraje |
| Nová složka v nabídce + | shoda: prázdná složka dole, název hned k přepsání |

## Dnes × nově (nic se neztratilo)

| Dnes | Nově |
|---|---|
| ⋯ a pravé tlačítko na řádku, × v Pohledech | ⋯ u pravého okraje (pravé tlačítko zůstává jako zkratka), × je v nabídce |
| F2, dvojklik, Delete, šipky | stejně; šipky chodí i přes hlavičky |
| ⚙ Nastavení podlaží, obnovení pohledů kolem budovy | tlačítka v hlavičce skupiny |
| Nový výkaz (výběr zdroje) | + u skupiny Výkazy |
| Nový pohled z okna, prázdný půdorys, situace | nabídka + |
| Základy, situace, výkresy obkladu, 3D | řádky ve svých skupinách |
| Filtr sady, hledání | *Dělit a filtrovat*, hledání nahoře |
| Zaškrtávání a hromadné úpravy | *Vybrat*, Ctrl a Shift + klik |
| Nastavení pohledu a úpravy pod seznamem | info box vlevo |
| Skupiny prvků: vybrat, vložit, přejmenovat | klik a ⋯ |
| Tažení (jen v Organizátoru) | v Organizátoru beze změny, nově i v Pohledech |

## OB5: Organizátor staré → nové (sepsáno před stavbou, zásada z 27. 12.: žádná funkce ani krok nezmizí)

| Dosud v Organizátoru | Nově |
|---|---|
| Klik na řádek vybere jen ten jeden, v obou sloupcích | stejně; víc řádků přidá zaškrtávátko, Ctrl nebo Shift + klik |
| Další klik na vybraný řádek: zůstane vybraný | stejně (odznačí ho zaškrtávátko nebo × *Zrušit výběr*) |
| Dvojklik nebo F2 na řádku: přejmenovat, u pohledu kusu celý název | stejně |
| Měřítko vpravo i u řádku v Projektu | stejně (panel Obsah ho v Projektu nemá) |
| Tažení z Projektu do Pohledů: zařadí, podlaží uloží jako pohled | stejně, navíc víc vybraných najednou a rovnou na složku |
| Tažení z Projektu nebo Pohledů na výkres, složku výkresů, do prázdna | stejně, navíc víc vybraných najednou |
| Klik na název kusu ho vybere celý, tažením jde celý na výkres, dvojklik nebo F2 ho přejmenuje | stejně; klik ho zároveň rozbalí nebo sbalí, přidat ho k výběru jde zaškrtávátkem |
| V Pohledech pohledy kusu pohromadě pod jeho názvem, × odebere celý kus | **mění se:** výchozí jsou složky jako v maketě, kde kus hlavičku nemá; odebrat celý kus jsou tam dva kliky (⋯ › *Odebrat celý kus z Pohledů*). Po *Dělit podle › Kus nebo místnost* je vše jako dosud |
| Všechny skupiny rozbalené | **mění se:** v projektu nad 20 řádků začínají řezy, pohledy a obklady sbalené jako v panelu; *Rozbalit vše* je jeden klik |
| Delete na řádku nedělal nic | nově maže v Projektu a odebírá v Pohledech, jako v panelu; vrátí Zpět |
| × v Pohledech u řezu, výkresu místnosti, 3D a celého kusu: odebere jedním klikem | stejně, × jsou pod sebou v jednom sloupci; uložený půdorys × nemá, jako dosud |
| Prázdné Pohledy: návod, co přetáhnout | stejně |
| Výkresy: klik vybere, dvojklik otevře a okno zavře, F2, Delete, ⋯, tažení mezi složkami | beze změny |
| + Složka…, Nový výkres (do vybrané složky), Umístit na výkres, Hotovo | stejně; tlačítko řekne, kolik pohledů a kam |
| Po umístění zůstane pohled i výkres vybraný | stejně |
| Esc zavře okno, klik mimo také | stejně; otevřenou nabídku nebo hledání zavře první Esc |
| Export | beze změny; v okně užším než 1440 px je pod Výkresy, ne vedle nich |
| Výkazy podle abecedy | v pořadí panelu Obsah |

Nově navíc: hledání, sbalení, dělení a filtr, ⋯ s celou nabídkou, hromadné úpravy, + v Pohledech. Klik na podlaží, řez
nebo pohled v Organizátoru dál neotevírá, otevře ho ⋯ › *Otevřít* a okno se zavře.

## Rozhodl Code (potvrdil uživatel 27. 12. 2026)

Na otázku „Schvaluješ grafiku na dílci, podhledy P3 a nové seznamy?“ odpověděl „Schvaluji vše“; viděl náhled
`nahledy/obsah-seznam` (`e986b6e66`). Na otázku „Schvaluješ vlastní složky pro pohledy?“ odpověděl „Schvaluji složky“;
viděl náhled `nahledy/obsah-slozky` (`a974e0d16`).

1. **Co je rozbalené na začátku:** Podlaží, seznam kusů a skupina s otevřeným pohledem. Do 20 řádků je rozbalené všechno;
   výkazy se nepočítají, má jich i prázdný projekt přes patnáct (opraveno při zapnutí, bez toho pravidlo neplatilo).
   Sama se skupina rozbalí jen u právě založeného pohledu a po kliku na patičku.
2. **Pořadí podlaží** zůstává shora dolů. Maketa je kreslí zdola, ale návrh říká „řazení zůstává, jak ho uživatel zná“.
3. **Nově zařazený** řez, fasáda, kus, obklad a 3D jde ke stejnému kusu, jinak do složky, kde je nejvíc pohledů téhož
   druhu; první svého druhu založí složku *Řezy*, *Pohledy*, *Nábytek*, *Obklady* nebo *3D*. Necháváš-li druh bez složky,
   zůstane bez složky i další. Uložený půdorys a situace zůstávají bez složky, dokud je nezařadíš.
4. **Umístit na výkres** z Projektu pohled nejdřív zařadí do Pohledů, vše vrátí jedno Zpět. Nový výkres se sám neotevře,
   nabídne ho hláška, aby šlo umisťovat dál.
5. **Delete v Pohledech** uložený půdorys smaže, ostatní druhy jen odebere z Pohledů (jako dnešní ×).
6. **Pohled na více výkresech** ukazuje všechna čísla a při dělení podle výkresu je v každé složce. Nečíslovaný výkres
   ukáže název.
7. **Sada** pohledu je v bublině a ve filtru, na řádku ne (maketa ji nemá).
8. **Prázdné skupiny** jsou schované, jen Výkazy zůstávají kvůli +.
9. **Šířka panelu** jde s přepínačem až na 36 % okna, aby se vešlo 520 px z makety.
10. **Barvy** `--warn-text` (malé písmo „bez výkresu“) a `--mark` (nalezený text) jsou nové v `theme.css`, podle makety.
11. **Nová složka** z nabídky pohledu přepne dělení na Složky, protože název se píše v hlavičce složky.
12. **Shift + klik** dobere jen řádky, které jsou vidět; sbalené skupiny vynechá.
13. **Pohled je nejvýš v jedné složce** a dvě složky nemají stejný název; přejmenování na obsazený název program odmítne.
14. **Smazaný nebo z Pohledů odebraný pohled** ze složky zmizí, složka zůstane i prázdná. Kopie jde hned pod
    originál, z kopie pohledu bez složky je také pohled bez složky (kontrola rozdílu 27. 12. 2026).
15. **Prázdné složky** se ukazují jen v celém seznamu; při hledání a filtru jsou schované. *Nová složka* filtr i hledání zruší.
16. **Při hledání a filtru** se pohled posune přes nejbližší viditelný řádek, skryté zůstanou na svých místech.
17. **Názvy složek** ze zkušebních projektů staršího formátu se nepřevádějí (vývojová fáze).

## Rozhodl Code (OB4 a OB5, schváleno 27. 12. 2026)

1. **Na výkres z Projektu** pohled zároveň zařadí do Pohledů, i v Organizátoru (podle makety; dřívější tažení řezu na
   výkres ho nezařadilo).
2. **Hromadně do složky** se přesunou i pohledy, které už v Pohledech jsou.
3. **Smazat** vynechá podlaží, tlačítko ukáže skutečný počet. Zámek a úpravy se týkají jen uložených půdorysů.
4. **Skupiny prvků** se nezaškrtávají, nejsou to pohledy.
5. **Nový výkres** pro víc pohledů má nejmenší formát A3 až A0, do kterého se vejdou; když se nevejdou, program to řekne.
6. **Hledání** v Organizátoru je společné pro oba sloupce.
7. **Starý hromadný panel** je pryč: styl, měřítko, složka, návrat ke stylu, zámek, odemčení i přenos úprav jsou v patičce.
8. **Patička** s hromadnými úpravami je v Organizátoru až od dvou vybraných řádků (maketa už od jednoho), aby neuhnula
   pod druhým klikem dvojkliku. U jednoho řádku je totéž v ⋯ a v tlačítku *Umístit*.
9. **Výběr** má každá záložka panelu svůj, hromadná úprava v Pohledech nezasáhne řádky zaškrtnuté v Projektu.
10. **Při hledání a filtru** vezme tažení jen řádky, které jsou vidět, i u celého kusu.
11. **Nový výkaz, kopie a pohled z okna** Organizátor nezavřou, objeví se v seznamu; otevřené jsou pod oknem.

## Rámeček uloženého pohledu (pokyn uživatele 31. 12. 2026, schváleno a zapnuto 31. 12. 2026)

Okno s pohledem z Obsah ▸ Pohledy má světlý rámeček a štítek, pracovní okno nic. Všechny druhy oken rozlišuje jedno
místo `session/saved-window.ts`; ukázka `?ukazka=ramecek-pohledu`.

**Rozhodl Code (potvrdil uživatel 31. 12. 2026):**

1. **Řez zařazený do Pohledů bez kopie** je v obou seznamech tentýž, rámeček proto má, ať se otevře odkudkoli.
2. **Klik na štítek** vrací pracovní okno jen u půdorysu; řez, fasáda, výkres místnosti, 3D, základy, strop a situace
   pracovní okno nemají, štítek je tam jen text.
3. **Úprava skupiny** má vlastní rámeček, uložený pohled v ní ustoupí. Při dočasném skrytí zmizí jen rámeček, štítek zůstane.
4. **Štítek** je pod popiskem okna; nevejde-li se do úzkého okna, zkrátí se nejdřív věta, pak název (celé v bublině).
5. **Dvě okna pod sebou** (strop a řez): je-li některé z nich pohled z Pohledů, rámeček má také, mění se v něm ten pohled.

## OB6: Výkresy v Organizátoru staré → nové (připomínka uživatele 1. 1. 2027, sepsáno před stavbou)

Náhled `nahledy/organizator-vykresy`, ukázka `?ukazka=obsah-dlouhy`. Formát dat beze změny. Tentýž seznam je v panelu Obsah ›
Výkresy. Kód `ui/sheet/SheetTree.tsx`, `SheetRow.tsx`, `PlacedRow.tsx`, `sheet-tree-drag.ts`.

| Dosud | Nově |
|---|---|
| *Nový výkres* v patičce založí výkres ve vybrané složce | stejně, navíc totéž nahoře u nadpisu; název je hned v poli (Enter potvrdí, Esc nechá výchozí) |
| Řádek výkresu: číslo, název, počet kreseb | stejně, tučně a se šipkou; pod ním všechny kresby: ikona druhu, celý název, měřítko |
| Klik na výkres: v Organizátoru vybere, v panelu otevře | stejně; rozbalí ho jen šipka nebo klávesy → a ← |
| Další klik na vybraný výkres: zůstane vybraný | stejně |
| Dvojklik na výkres otevře a Organizátor zavře | stejně |
| F2 na výkresu, F2 a dvojklik na složce: přejmenovat; Delete na výkresu: smazat | stejně; po přepsání zůstane řádek aktivní |
| ⋯ i pravé tlačítko: u výkresu Otevřít, Přejmenovat, Duplikovat, Smazat; u složky Přejmenovat, Smazat | stejně, ve vzhledu nabídek Obsahu |
| Klik na složku ji vybere pro nový výkres | stejně; šipka ▾ nic nesbalovala, místo ní je ikona složky |
| Pohled puštěný na výkres | stejně, navíc i na kterýkoli řádek pod ním; rámeček je kolem celého výkresu |
| Pohled puštěný na složku nebo do prázdna založí výkres s názvem podle pohledu | stejně, název je navíc hned v poli; pod dlouhým seznamem je pro to stálý pruh |
| Výkres přetažený na jiný výkres nebo složku se přesune | stejně; místo ukáže čára před výkresem nebo za ním |
| – | kresba: klik vybere její výkres (v panelu ho otevře a kresbu označí), dvojklik otevře pohled, F2 ho přejmenuje, Delete kresbu odebere z výkresu |
| Přesun kresby jen z info boxu kresby (*Přesunout › na výkres…*) | tam zůstává, navíc tažení na jiný výkres, složku nebo do prázdna a ⋯ › *Přesunout na výkres…* |
| Odebrání kresby jen na výkresu (Delete, info box) | tam zůstává, navíc ⋯ › *Odebrat z výkresu* |
| Šipky nahoru a dolů v seznamu výkresů nedělaly nic | chodí po řádcích jako v Projektu a Pohledech |
| Export v okně do 1439 px stále rozbalený pod Výkresy | **mění se:** je sbalený pod nadpisem, všechny volby ukáže jeden klik; v širším okně beze změny |
| *Umístit* bez vybraného výkresu založí nový | stejně, název je hned v poli; první Esc zavře pole, druhý okno |
| Hledání, výběr a umístění z Projektu a Pohledů, + Složka…, Hotovo, Esc | beze změny |

## Rozhodl Code (OB6, schváleno)

Uživatel 2. 1. 2027 náhled nového Organizátoru výkresů schválil, jde do hlavní verze.

1. **Název potvrzený beze změny** zůstane automatický: prázdný výkres se pak pojmenuje podle prvního pohledu jako dosud.
   Jakmile název napíšeš, pohledy ho už nezmění.
2. **Kresba puštěná na složku nebo do prázdna** (i ⋯ › *Na nový výkres*) založí výkres téhož formátu a razítka, takže zůstane na svém
   místě na papíře. Umí to jeden příkaz `sheet.transferDrawing` bez *toSheetId*, i přes AI.
3. **Dvojklik na kresbu** otevře její pohled (Revit: dvojklik na pohled pod výkresem v prohlížeči projektu), *Ukázat na
   výkresu* je v ⋯.
4. **Sbalení** si pamatuje prohlížeč, zvlášť pro Organizátor a pro panel; výkres, na který něco pustíš, se rozbalí, ať
   je vidět, co na něm je.
5. **Výkaz na víc listech** má u řádku *část 1*, *část 2*. Kresba smazaného pohledu se ukáže jako *chybí pohled* a jde odebrat.
6. **Složky výkresů** se dál nesbalují, *Sbalit vše* sbalí výkresy.

## Kresba mimo rámeček: Posunout do rámečku (2. 1. 2027, čeká na schválení)

Za přepínačem `?flags=posun-do-ramecku`, ukázka `?ukazka=posun-do-ramecku`. Formát dat beze změny. Zda kresba přesahuje,
počítá dál jen `sheet/overflow.ts` (info box, export i nový pruh); kam ji posunout, hledá `sheet/into-frame.ts`, příkaz
`sheet.moveIntoFrame`. Podklad: `revize/2027-01-02-zkouska-novinek.md`, oddíl Otočená kresba u kraje listu.

**Rozhodl Code (k potvrzení):**

1. **Upozornění je pruh nahoře v okně výkresu**, ne hláška na pár vteřin: drží, dokud kresba přesahuje, ať se to stalo
   jakkoli (i Zpět, změna modelu). *×* ho zavře, dokud se poloha, velikost kresby nebo papír zase nezmění.
2. **Posunutá kresba se hrany dotkne** (rámečku, razítka, vedlejší kresby), mezera se nepřidává. Kratší posun není.
3. **Počítá se i titulek.** U pravého kraje se dlouhý titulek zmenší jako při tažení, kvůli němu se kresba neodsouvá.
4. **Jiné kresbě se vyhne, i když je to dál.** Když volné místo není, kresbu posune tam, kde zakryje nejmíň kreseb, a
   vypíše je. Texty a 2D kresbu na listu nehlídá; situace přes celý list nepřekáží.
5. **Prázdný roh kresby pod razítkem nevadí**, stejně jako dosud u upozornění.
6. **Otočit se radí jen tehdy**, když se kresba po otočení do rámečku vejde; u výkazu se místo měřítka radí rozdělit ho.
