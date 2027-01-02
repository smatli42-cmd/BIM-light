---
id: vykresy
nazev: Výkresy a Organizátor
oddil: Začínáme
poradi: 24
---
**Výkres** je list papíru s rámečkem a razítkem, na kterém leží **kresby** – živé odkazy na pohledy projektu
(uložený pohled podlaží, řez nebo pohled, výkres místnosti,
[3D pohled](napoveda:3d-na-vykrese)). Kresba se nikdy neaktualizuje ručně: změníš-li
model nebo pohled, změní se i na výkrese. Měřítko a výřez patří pohledu. Vzor je *Organizátor* v Arditu
a *Layout Book* v Archicadu ([ukázka](ukazka:vykresy)).

## Jak na to

- **Obsah › Výkresy** ukazuje výkresy po **složkách** (části dokumentace: C Situační výkresy, D.1.1
  Architektonicko-stavební řešení, Atypy, Interiér…). **+ Složka…** přidá složku z předvolby.
- Číslo výkresu se tvoří samo: předpona složky + pořadí (**D.1.1.01**). Přetažením výkresu do jiné složky
  nebo na jiné místo se čísla přepočítají. Ručně zapsané číslo zůstane, automatická ho přeskočí; **Nečíslovat** vyřadí titulní list.
- **Organizátor** (tlačítko v Obsahu › Výkresy) má sloupce **Projekt → Pohledy → Výkresy → Export**.
  Do **Pohledů** táhni podlaží (uloží se jako pohled), řez, pohled nebo výkres místnosti (spárořez); **✕**
  ho z Pohledů odebere (v projektu zůstane). Táhni podlaží, řez, výkres místnosti nebo pohled na výkres =
  kresba; na složku nebo do prázdna = **nový výkres**. Totéž tlačítky *Nový výkres* a *Umístit na výkres*.
- **Nejdřív výkres, pak pohledy:** v Organizátoru klikni na **+ Nový výkres** u nadpisu Výkresy, napiš název a potvrď
  **Enter** (**Esc** nechá výchozí). Vznikne ve vybrané složce. Potom na něj přetáhni pohledy.
- **Co je na výkresu:** pod tučným názvem výkresu jsou všechny jeho kresby s druhem, názvem a měřítkem. Šipka před
  výkresem je sbalí a rozbalí, *Sbalit vše* platí pro celý seznam. V Organizátoru jsou výkresy rozbalené, v panelu
  Obsah › Výkresy sbalené; program si to pamatuje. Pohled jde pustit na výkres i na řádky pod ním, rámeček ukáže kam.
  Pruh pod seznamem založí **nový výkres** a nabídne název.
- **Kresba v seznamu:** přetáhni ji na jiný výkres, nebo použij **⋯**: *Otevřít pohled*, *Ukázat na výkresu*, *Přesunout na
  výkres…*, *Odebrat z výkresu* (i **Delete**). Dvojklik otevře pohled, **F2** ho přejmenuje všude.
- **Seznamy v Organizátoru:** Projekt a Pohledy mají stejné skupiny,
  složky a hledání jako panel Obsah. Klik vybere jeden řádek, zaškrtávátko nebo Ctrl a Shift + klik přidá další.
  *Umístit N pohledů na …* dá vybrané na vybraný výkres, bez něj na nový. Vybrané jdou i přetáhnout najednou, na výkres
  i na složku Pohledů; celý kus nábytku táhni za jeho hlavičku. **✕** odebere z Pohledů, **⋯** má celou nabídku.
- **Přejmenovat:** **F2** nebo dvojklik na pohled, podlaží nebo řez v Organizátoru; **F2** na výkres, dvojklik
  nebo **F2** na složku; v Obsahu › Pohledy **F2**. Každé přejmenování je jeden krok Zpět.
- **Smazat výkres nebo složku:** **⋯** na konci řádku v Obsahu › Výkresy i v Organizátoru (pravé tlačítko je
  zkratka k témuž), u výkresu i klávesa **Delete**. S výkresem zmizí jeho texty a 2D kresba, pohledy zůstanou
  v projektu. *Smazat jen složku* výkresy nechá – budou bez složky a přečíslují se. Obojí vrátí jeden krok Zpět.
- **Duplikovat výkres:** **⋯** › *Duplikovat*. Kopie „… (kopie)“ dostane další volné číslo ve složce a stejný formát,
  razítko, kresby (poloha, ořez, titulky), texty i 2D kresbu. Kresby ukazují na **tytéž pohledy**: změna měřítka pohledu
  se projeví na obou výkresech. Výkaz rozdělený na díly pokračuje v kopii samostatně.
- **Přesunout kresbu na jiný výkres:** vyber kresbu, v info boxu **Přesunout › na výkres…** (nebo ji přetáhni v seznamu výkresů). Poloha na papíře, ořez i titulek
  zůstanou; když kresba na menším listu přečnívá, program upozorní.
- **Dvojklik** na výkres ho otevře v okně (záložka okna). Kresbu táhni myší: přichytí se k okrajům rámečku,
  k okrajům a osám jiných kreseb a k **projekční vazbě** (stejné místo modelu nad sebou – půdorys a řez, nebo
  stejné výšky vedle sebe u řezů). **Alt** = bez přichycení, **Shift** = jen svisle nebo vodorovně, **šipky**
  posunou o 1 mm (se Shift o 10 mm), **Delete** kresbu odebere. Dvojklik na kresbu otevře její pohled.
- V info boxu vlevo ve skupině **Razítko** je číslo, název (prázdný = název první kresby), údaje výkresu (vypracoval,
  kontroloval, datum vydání, změna, status). Prázdné pole bere hodnotu z
  [Informací o projektu](napoveda:informace-o-projektu). Vybraná kresba má měřítko (patří pohledu – změní ho
  všude), titulek (zaškrtávátko *Titulek* ho skryje) a *Odebrat z výkresu*.
- **Titulek kresby** je celý řádek s poli – výchozí `{Číslo kresby}  {Název pohledu}  {Měřítko}`. **Dvojklik
  na titulek** (nebo pole *Text titulku*) ukáže celý řádek: číslo i měřítko smíš smazat, přesunout nebo k nim
  připsat text; pole se dál počítají (změna měřítka se propíše). Přepis platí jen pro tuto kresbu, *Výchozí
  text titulku* ho vrátí. Vzor pro všechny kresby výkresu je v info boxu výkresu (*Vzor titulků*).
- **Titulek přesuneš tahem** nezávisle na rámečku: přichytí se pod nebo nad kresbu, k levému okraji a ke středu
  (**Alt** = bez přichycení); s kresbou pak jede. *Vrátit polohu titulku* ho dá zpět pod kresbu.
- **Ořez kresby:** vybraná kresba má na rámečku úchopy – táhni hranu nebo roh a kresba se ořízne (obsah stojí,
  mění se jen rámeček). Platí pro půdorys, řez, pohled, výkres obkladu i výkres kusu. *Zrušit ořez*
  v info boxu vrátí celý pohled. Ořez patří kresbě na tomto výkrese.
- **Otočit kresbu:** klikni na kresbu pohledu a stiskni **R** (o 90° proti směru hodin; dál 180, 270 a zpět 0), nebo
  nahoře **Otočit ▾** › *O 90° doleva / doprava / O 180°*, nebo v info boxu pole **Otočení** a šipky vedle něj.
  Rámeček se otáčí kolem svého středu, každé otočení je jeden krok Zpět. Texty a kóty zůstanou čitelné (zdola nebo
  zprava), titulek stojí pod kresbou vodorovně. Výkaz a legenda se neotáčejí.
- **Kresba mimo rámeček:** když kresba po otočení, posunu, změně měřítka nebo papíru přesáhne rámeček nebo zajede pod
  razítko, napíše to pruh nahoře v okně výkresu. **Posunout do rámečku** ji posune nejkratší cestou dovnitř (jeden krok
  Zpět), jiné kresbě se vyhne, je-li volné místo. Sama se kresba neposune nikdy; *×* upozornění zavře a nechá ji, kde je.
  Větší kresbě než rámeček tlačítko chybí a pruh poradí: zmenšit měřítko, otočit, nebo větší papír.
  Vyzkoušej ve scéně [Kresba mimo rámeček](ukazka:posun-do-ramecku).
- **Výkres nábytku:** [Výkres kusu](napoveda:vykres-kusu) v info boxu skříně nebo sestavy; pohledy
  kusu zařadíš do Pohledů a z nich na výkres, *Na list* udělá obojí najednou a zarovná je.
- **Razítko CZ** se vyplní samo: kancelář, hlavní projektant, stavba, investor, stupeň, část (složka), název
  a číslo výkresu, měřítko (víc měřítek = „dle výkresu“), formát, datum, „výkres X z Y“. Formát vybereš
  v info boxu › **List** (A4 až A0, skládané A4×3 až A4×6, na šířku nebo na výšku).
- **Stavba** v razítku CZ i ve studii je *Název stavby* z Informací o projektu; není-li vyplněný, název projektu. Vlastní
  razítko ukazuje pole, které v něm je: *Název projektu*, *Název stavby*, nebo *Stavba* (skupina Výkres), která se chová
  jako v razítku CZ.
- **Vlastní razítko**: v info boxu výkresu › *Razítko* vyber *Razítko CZ*, *Razítko CZ –
  studie* (úzký pruh dole) nebo vlastní razítko projektu. *Upravit razítko* otevře editor (vestavěné se nejdřív
  zkopíruje do vlastního). Vlevo nástroje Čára, Obdélník, Šrafa, Text, **Pole** (klik → *Vložit pole* po
  skupinách: Projekt, Stavba, …, Výkres) a **Logo** (tah = obdélník, obrázek se bere z panelu Údaje ›
  Zpracovatel › Logo). V textu jde pole napsat i rukou: `Měřítko: {Měřítko}`. Na plátně jsou vyplněné hodnoty,
  *Ukázat názvy polí* ukáže názvy; žlutě = pole bez hodnoty (jen na obrazovce, na výkrese ne). Vybraný text
  upravíš v info boxu vlevo, Delete ho smaže, Ctrl+Z vrátí. Razítko je ukotvené vpravo dole a platí pro všechny
  formáty.
- **Kóty v razítku:** nástroj **Kóta** v editoru razítka – klik na konec nebo roh, na čáru kdekoli po délce, do
  textu nebo na okraj razítka (čtvereček s popisem ukáže, kam se kóta chytí), klik na druhý bod, třetí klik umístí
  kótovací čáru: kurzor vedle bodů = svislá kóta, nad nebo pod nimi = vodorovná. Kóta ukazuje skutečný rozměr
  v mm papíru. **Dvojklik** na kótu (i za číslo, v nástroji Kóta i Výběr) nebo Enter na vybrané kótě otevře pole
  s číslem: nové číslo posune čáru nebo roztáhne obdélník. Kóty jsou modré
  a jen pomůcka editoru – na výkrese ani v tisku nejsou.
- **Kreslení v razítku a na výkrese** funguje jako v půdorysu: čtvereček s popiskem ukáže konec, střed,
  průsečík, kolmo, bod na čáře nebo roh razítka; čára drží směr po 15° (Shift jen vodorovně / svisle), tečkované
  pomocné čáry vedou vodorovně a svisle od bodů kresby. Tracker u kurzoru ukazuje délku a úhel – přesnou délku
  napiš číslem a potvrď Enter. Volná délka se zaokrouhluje po 0,5 mm; Alt přichycení vypne. Text se srovná
  i účařím, středem nebo horní hranou s jiným textem, takže písma různých velikostí sedí na jedné lince.
- **Razítko:** v info boxu výkresu **Nové razítko** (šířka a výška, *Vytvořit*) založí prázdné
  razítko rovnou na výkres a otevře editor. Editor ukazuje celý list (formát výkresu); *Náhled na listu* A4 / A3
  a *Na šířku* ho přepnou – razítko je vpravo dole, jen náhled. Vybraný text,
  čára nebo obdélník (i víc najednou) má v info boxu **Posun o** (mm papíru, pamatuje se) a tlačítka ↑ ↓ ← →
  – opakovaný posun dá vždy stejný výsledek. Šipky na klávesnici posunou o 0,5 mm, se Shiftem o hodnotu z pole.
  Text, čáru i obdélník posuneš i tahem kdekoli za ně (přichytí se vložným bodem). Tah do prázdna táhne okno
  výběru: zleva doprava celé prvky, zprava doleva i protnuté; Shift přidá, Ctrl odebere. **Shift+Z** (nebo
  🔒 Zamčeno v info boxu) prvek zamkne – kóta ani tah ho pak neposune; obrys razítka je zamčený sám. Tahem za
  obrys posuneš **celé razítko** od rohu rámečku (také pole *Od rohu* v panelu razítka). V info boxu výkresu
  skupina **Okraje** nastaví okraje zvlášť, pero čáry rámečku a ořez listu; zaškrtávátko **Rámeček** rám vypne (okraje platí dál).
- **Text na výkrese**: vlevo v okně výkresu nástroje Výběr, **Na výkres** a **Kreslit 2D** (text, čára,
  obdélník… i úpravy).
  Text kliknutím umístíš a napíšeš, Výběrem ho vybereš (upravíš v info boxu vlevo), tahem úchytu posuneš,
  Delete smaže, Ctrl+Z vrátí. Je to stejný text jako v půdorysu, jen patří výkresu.
- **Výkaz a legenda na výkrese**: v Organizátoru ve sloupci Projekt › *Výkazy* táhni
  výkaz na výkres (nebo v okně výkazu *Umístit na výkresy*, dlouhý výkaz se rozdělí na víc listů). Je to stejná tabulka jako v okně výkazu – po změně modelu se sama přepočítá. Titulek je
  název výkazu nad tabulkou.
- **Seznam výkresů:** nový výkaz se zdrojem *Výkresy (seznam výkresů)* – číslo, název, formát a měřítko v pořadí
  Organizátoru. Dej ho na titulní list jako každý výkaz. V nastavení výkazu jde přidat sloupce **Datum** a **Změna**;
  ukazují totéž co razítko (prázdný údaj výkresu se bere z Informací o projektu).
- **Export do PDF**: *Soubor › Exportovat PDF…* nebo tlačítko na otevřeném výkresu – [podrobně](napoveda:export-pdf).
- **Nejmenší, kam se vejde** (info box › List): zvolí nejmenší formát (A4 → A0, pak A4×n), do kterého se
  vejdou kresby, texty a razítko. Obsah zůstane na místě vůči razítku vpravo dole.
  Když kresba po změně měřítka nebo modelu přeroste rámeček nebo zajede pod razítko, je tu upozornění; stejné
  dostaneš po exportu do PDF.

## Pro AI

Příkazy `sheetFolder.create / update / delete`, `sheet.create / update / move / delete`, `sheet.place`,
`organizer.addView / removeView`, víc najednou `organizer.addViews / placeViews / removeViews` (sloupec Pohledy; seznam v `sheet.list` › *views*), `sheet.cropDrawing`, `sheet.setDrawingTitle` (celý řádek s poli), `sheet.setTitlePos`, `sheet.setTitleTemplate`
(ořez kresby; celý rozsah pohledu ukáže `sheet.drawings` › *box*)
(i podlaží rovnou a do nového výkresu), `sheet.moveDrawing`, `sheet.removeDrawing`, kopie výkresu `sheet.duplicate`, kresba na jiný výkres `sheet.transferDrawing` (bez *toSheetId* na nový výkres ve složce *folderId*), `sheet.setDrawingTitle`;
otočení `sheet.rotateDrawing`, kresba mimo rámeček `sheet.moveIntoFrame` (které to jsou: `sheet.drawings` › *overflow*), čára rámečku `sheet.setFrame` › *visible*; dotazy `sheet.list` a `sheet.drawings`. Razítko: `titleBlock.duplicate` (i rovnou na výkres › *sheetId*),
`titleBlock.create / update / delete`, `titleBlock.addField`, kóty `titleBlock.addDim / setDimValue /
deleteDim`, posun `selection.move › draftIds, vector`, nové razítko na výkres `titleBlock.create › sheetId`, kresba `draft.create › titleBlockId`, výběr
`sheet.update › titleBlockId`; dotazy `titleBlock.list` a `titleBlock.fields`. Logo: `project.setInfo ›
officeLogo` (data URL). Obsah výkresu: text `draft.create › sheetId`, výkaz `sheet.place › source { kind:
schedule }`, seznam výkresů `schedule.create { source: sheets }` (datum a změna: sloupce *issueDate* a *revision* v `schedule.update`), `sheet.fitFormat`; `sheet.drawings` vrátí
i *texts* a *smallestFormat*.

## Zatím ne

Typy textu (TX); razítko v souboru kancelářského standardu (šablona a Převzít nastavení ho
přenesou); tisk rovnou na tiskárnu.
