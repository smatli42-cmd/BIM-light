# BIM-light – stav: výkres interiéru (atypy nábytku)

Zadání: `docs/navrh-vykres-interieru.md` (schváleno 2026-12-11). Funkce za přepínačem `?flags=interier`,
náhled `nahledy/interier` (…/nahled/interier/), scéna `?ukazka=interier`.

Pokyn uživatele 2026-12-12 (přes koordinátora): „koty u nabytku se zadne neobjevi ani pri zapnuti zatrzitka
a ja potrebuji kotovat, pridavat popisky, texty, znacky a vse ostatni rovnou v pohledu … budu chtit mit
moznost nastavit si vlastni kotovaci styl vcetne barvy kot“; dřív „pri pohledu z boku na skrin daly zapnout
skryte hrany a u nich volba zobrazeni“, „u rezu u nabytku potrebuji vypnout tlustou caru“. Řezy si uživatel
dělá sám a skříně do nich vkládá sám – proto I1 nejdřív anotace v pohledu a řezu, výkres místnosti (4.2)
a popisky dílců generované (4.4) až další krok.

## I1 – anotace v pohledu a řezu, kótovací styl, sada Nábytek

Akceptační list:

0. **Chyba (drobnost `auto/koty-skrini-rez`):** zaškrtnuté *Kóty skříní po dílcích* v řezu ve střední
   podrobnosti (výchozí řez uživatele) kreslí kóty po dílcích i celkové.
1. **Kóta k dílcům skříně:** nástroj Kóta v okně řezu / pohledu se přichytí k levé a pravé hraně
   i horní a spodní hraně každého viditelného dílce skříně (bok, police, dno, čelo…); kóta drží odkaz na
   dílec – po změně skříně (výška, posun police) se přepočítá. Výšková kóta se přichytí k horní a spodní
   hraně dílce (pracovní deska, police).
2. **Text** v okně řezu i v půdorysu: nástroj *Text* (2D kresba), klik → napsat text; výška písma
   v mm papíru (výchozí 2,5), patří řezu / podlaží a aktivní skupině anotací (základ 28), jde přesunout
   a přepsat.
3. **Popiska** (text s odkazovou čarou): klik na hrot, klik na zalomení, text; klik hrotem do dílce
   skříně předvyplní text z role a dekoru („nast. police – dřevodekor“, „ZÁDA BÍLÁ“), jde přepsat.
4. **Kótovací styl:** Nastavení kót stylu má navíc *Barva kót* a *Typ čáry kót*; platí pro ruční kóty
   v půdorysu, řezu a pohledu, pro automatické kóty skříní i pro kóty v editoru skříně; uloží se do stylu
   (Uložit do stylu / Uložit jako nový styl) a přenese balíčkem zobrazení.
5. **Sada Nábytek** v přepínači sad (za přepínačem): jemná podrobnost, 1:25, skupina anotací
   „Kóty a popisky – nábytek“ (nové anotace v ní), značky řezů vidět (připomínka uživatele 2026-12-12,
   v pohledu jdou skrýt v hladinách), výškové kóty Projektu skryté, kóty skříní
   zapnuté, stavba šedě (pravidlo grafiky), nábytek černě, kóty modře (barva kót stylu; pokyn uživatele
   2026-12-12), řez nábytkem tlustě (změna 2026-12-27, uživatel „Ano, tlustý“; dřív tence).
6. **Skryté hrany nábytku** (položka stylu, dřív *Dílce za dvířky*): dílce zakryté bližším dílcem
   (dvířky, bokem, zády) čárkovaně – i v pohledu z boku na skříň; zap/vyp, typ čáry (výchozí jemně
   čárkovaná), pero, barva.
7. **Řez nábytkem tlustou čarou** (položka stylu): vypnutá = obrys řezaných dílců perem pohledu (tence);
   výchozí zapnutá ve Studii a Projektu, vypnutá v Nábytku. **Změna 2026-12-27** (uživatel „Ano, tlustý“):
   zapnutá i v Nábytku; uložené projekty si nechají své nastavení. Pero, typ čáry a barva položky platí pro obrys
   řezu skříní, pracovních desek i předmětů.

## Rozhodl Code (k potvrzení)

1. **Odkaz kóty na dílec** = nový druh odkazu kóty v řezu `{ kind: 'board', elementId, boardId, side }`
   (jako bok stěny); smazaný dílec kótu zneplatní stejně jako smazaná stěna (kóta se nekreslí).
2. **Text a popiska jsou 2D kresba** (základ 22: jedno jádro) – nové tvary `text` a `label` položky
   kresby; platí v půdorysu i řezu, bez nového druhu dat. Popiska v I1 není asociativní (hrot je bod
   výkresu); text z dílce se předvyplní při vložení.
3. **Zaškrtnuté *Kóty skříní po dílcích*** je výslovná volba pohledu – kóty vzniknou i tam, kde je
   podrobnost stylu skrývá.
4. Barva kót `null` = barva z grafiky kategorie kót – dosavadní vzhled. Položka *Kóty skříně* je od
   2026-12-12 jen zapnout / vypnout; pero, barvu a čáru mají kóty skříně z nastavení kót jako ostatní kóty.
5. **Kóty nábytku běžnou kótou** (pokyn uživatele 2026-12-12 přes koordinátora): v půdorysu nový druh
   obrysu kóty `cabinet` (skříň + dílec; hrany 0–3 obrys dílce, 4 osa po šířce, 5 osa po hloubce, rohy);
   při shodě os vyhraje dílec svislý v půdorysu. V řezu osa dílce jen napříč jeho tenkou stranou (police
   výškově, bok po výkrese). Řetěz v řezu jako v půdorysu: klik na cíl přidá, klik do volna usadí (jeden
   krok Zpět), Esc vrátí poslední cíl. Odkazová čára kóty k dílci vede od okraje dílce s mezerou.
6. Číslo kóty mezi dílci téže skříně se nepřepisuje (rozměry mění editor skříně); mezi skříní a stavbou
   posune celou skříň.
7. **Zarovnání kót v řezu a pohledu** (připomínka uživatele 2026-12-12): jako v půdorysu – čára se do 8 px
   přichytí na rovnoběžnou kótu téhož řezu, jsou-li kóty podél čáry do 5 m od sebe; uloží se jen poloha
   (skupina zarovnání jako v půdorysu ne). **Kótovací styl…** u vybrané kóty otevře Nastavení kót stylu
   pohledu, ve kterém kóta leží.
8. **Značky řezů v sadě Nábytek vidět** (připomínka uživatele 2026-12-12, mění bod 5): skupina anotací
   *Řezy a pohledy* je v kombinaci vrstev Nábytek zapnutá; skrýt jde v pohledu (Vrstvy). Výškové kóty
   Projektu zůstávají skryté – jsou to kóty stavby, interiér má vlastní.
   Nové kóty a popisy v řezu jdou dál do skupiny nábytku: styl má nepovinnou *skupinu anotací v řezu*
   (`sectionAnnotationLayerId`), Nábytek ji má nastavenou; bez ní platí Řezy a pohledy.
9. **Písmo textu a popisky** (připomínka uživatele 2026-12-12; Revit Text Type): styl má *Texty a popisky*
   (výchozí výška 2,5 mm, písmo = písmo výkresu stylu); nový text bez výšky ji dostane, písmo se bere živě
   (text bez vlastního písma změní písmo se stylem). Text a popiska mají nepovinné písmo, tučně, kurzívu;
   text zarovnání vlevo / na střed / vpravo; popiska barvu textu (chybí = barva čáry) a zakončení tečka
   (výchozí, ČSN) / šipka (ISO 129, 2,5 mm) / nic. Automatické kóty skříně (položka *Kóty skříně*) jsou
   výchozí vypnuté ve všech stylech i v sadě Nábytek; editor skříně si celkovou hloubku zapíná sám.

## I1c – označení, vlastnosti a výpis nábytku

Zadání koordinátora 2026-12-14 (uživatel spustil). Přepínač `?flags=i1c`, náhled `nahledy/i1c`
(…/nahled/i1c/), scéna `?ukazka=i1c`. **Schváleno uživatelem 2026-12-14** („jinak je vše OK“, i s doplněním Přidat popisku /
Popsat nábytek a body Rozhodl Code); přepínač zapnut natrvalo, SCHEMA 106 (po D2–D3). Mění formát dat (označení předmětu, zdroj výkazu, filtr místností,
vazba popisky) → `SCHEMA_VERSION` +1.

Akceptační list:

1. **Označení se přidělí samo:** nová skříň dostane A01, další A02; volný předmět N01, N02 (vlastní řada).
   Po smazání A01 dostane další nová skříň A01 (nejmenší volné, jako okna – STAV-celistvost 8).
2. *(U skříní změněno 2026-12-22, viz Označení po druzích.)* **Kopie dostane nové označení:** Kopírovat, kopie na jiné podlaží, duplikace podlaží a vložení ze schránky
   dají kopii nejmenší volné číslo řady; originál si označení nechá.
3. **Ruční přepis a přečíslování:** `furniture.setMark` přepíše označení (A12); stejné označení u jiného kusu
   (skříně i předmětu) se odmítne. `furniture.renumberMarks` přečísluje řadu skříní nebo předmětů od čísla
   start podle přidání nebo podle polohy (podlaží, shora dolů, zleva doprava).
   *(Pořadí a ruční označení změněny 2026-12-22, viz „Čísla za sebou“.)*
4. **Údaje kusu** (dotaz `furniture.list`): označení, název, rozměry š × h × v, materiál / dekor, podlaží
   a místnost. Místnost = ta na stejném podlaží, do jejíhož obrysu padne střed půdorysu kusu (Revit Room
   u Furniture); mimo místnosti prázdné.
5. **Výpis nábytku** = výkaz (zdroj *Nábytek*, předvolba *Výpis nábytku*): Označení, Název, Rozměry,
   Materiál, Podlaží, Místnost, Počet; filtr Podlaží i Místnost; bez rozpisu sečte stejné kusy do počtu.
6. **Popiska nábytku:** popiska 2D kresby vložená hrotem do skříně / předmětu v půdorysu se na kus naváže
   a ukazuje živě jeho označení (volitelně i název, rozměry, materiál, místnost). Přepis označení změní
   text popisky; smazaný kus nechá poslední text. Přepsaný text při vložení = obyčejná popiska.
   *(Vzhled změněn 2026-12-22 na kolečko, viz „Popiska nábytku v kolečku“; totéž u bodu 8.)*
7. **Ovládání:** v informacích o skříni / předmětu pole *Označení*; v Projektu › Výkazy zdroj *Nábytek*;
   ve výkazu filtr Místnost – vše jen se `?flags=i1c`. Příkazy a dotaz v registru, krok ve scénáři AI.
8. **Popisky jedním klikem** (připomínka uživatele 2026-12-14, Revit Tag All Not Tagged): vybraný kus
   (i víc) › *Přidat popisku* (`label.add`), místnost › *Popsat nábytek* a podlaží › *Popsat
   všechen nábytek* (`label.addAll`). Popiska vedle kusu, navázaná, s označením; kus s popiskou
   další nedostane; jeden krok Zpět, hláška „Přidána 1 popiska / Přidáno N popisek“.

### Rozhodl Code (I1c, potvrzeno uživatelem 2026-12-14)

1. **Řada označení podle návrhu, ne „S01“:** zadání koordinátora psalo S01, S02…, návrh výkresu interiéru
   (4.4, česká praxe) má u truhlářských atypů A01… – skříně na míru proto **A01**, volné předměty vlastní
   řada **N01** (S1 už je značka typu stolu / pohovky, „S01“ by se s ní pletlo). Řady sdílejí jeden prostor
   označení (A01 nemůže mít skříň i předmět). Doplňky a zařizovací předměty (I2, I3) označení nedostanou.
2. **Označení kusu předmětu** je nové volitelné pole `Item.mark` (Revit: Mark instance vedle Type Mark);
   značka typu předmětu (Ž1, S1) zůstává. Kus bez uloženého označení (starší soubor) dostane číslo podle
   pořadí přidání; skříň s prázdným označením stejně.
3. **Místnost kusu** = střed obrysu kusu v půdorysu v obrysu místnosti stejného podlaží (mimo ostrovy);
   kus přes dvě místnosti patří té, kde je jeho střed. Místnost se neukládá, počítá se vždy.
4. **Popiska nábytku = popiska 2D kresby s vazbou** `link { elementId, fields }` (ne nový druh anotace):
   text se skládá živě z údajů kusu spojených pomlčkou („A01 – Šatní skříň“); uložený text je poslední
   stav pro případ smazaného kusu. Ruční přepis textu vazbu zruší. V řezu se popiska dál předvyplňuje
   z dílce (I1).
5. **Výpis nábytku** = zdroj výkazu `furniture` (ne nová předvolba ve všech projektech); pracovní desky
   do výpisu nepatří (jsou v legendě dílců).
6. **Poloha popisky jedním klikem:** hrot ve středu kusu, zalomení 5 mm papíru (× měřítko prvního pohledu
   podlaží) šikmo za pravým horním rohem obrysu, text na poličce vpravo – vždy mimo obrys kusu. Kolize
   s jinými popiskami se neřeší (popisku jde posunout úchopem). *(Neplatí od 2026-12-22: kolečko na středu kusu.)*

## Označení po druzích (2026-12-22)

Rozhodnutí uživatele 2026-12-22: „Stejne skrine budou mit stejnou popisku“ (Revit Type Mark). Mění I1c body 1–3
u skříní; volné předměty (řada N) zůstávají. **Schváleno uživatelem 2026-12-22**,
sloučeno do main; scéna `?ukazka=oznaceni-druhu`. Bez přepínače (mění označení v datech), formát dat se nemění (SCHEMA 141).

Akceptační list:

1. Tři stejné skříně mají všechny A01, všechny popisky ukazují A01.
2. Výpis nábytku je sečte do jednoho řádku: A01 … 3 ks.
3. Kopie (Kopírovat, jiné podlaží, schránka, duplikace podlaží) i druhé vložení z knihovny si nechá A01.
4. Úprava jednoho kusu mu dá nejmenší volné číslo; shodne-li se s jinou skříní, převezme její označení.
5. Ruční přepis změní celou skupinu stejných skříní; jeden krok Zpět.
6. Poloha, natočení, podlaží, místnost a název shodu neovlivní. Zrcadlená (levá / pravá) je jiná.
7. Stejně příkazem AI; `furniture.list` ukáže skupinu (`sameIds`).

### Rozhodl Code (Označení po druzích, k potvrzení)

1. **Stejná = vyrobí se podle jednoho výkresu:** dílce, přihrádky, čela, kování, materiály a dekory, obklady,
   vložené spotřebiče. Nerozhoduje, jak skříň vznikla (id a pořadí dílců, zámky, zapsaná výchozí hodnota), ani
   stav a varianta. Souměrná skříň je po zrcadlení stejná. Skříň seříznutá střechou je jiná než neseříznutá,
   i když se liší jen polohou – je to jiný výrobek.
2. **Upravuje-li se skříň, která je svého druhu jediná**, číslo si nechá. Upraví-li se jedním příkazem celá
   skupina stejně, také. I skříň s ručním označením (K1) dostane po odlišení od ostatních volné číslo řady A.
3. **Nová skříň se zadaným označením** (`cabinet.create` › mark), která je stejná jako skříň v projektu, převezme
   označení té stávající – skupina má přednost.
4. **Sestavy:** stejná sestava (kusy, vzájemná poloha, společné díly, pracovní desky) má stejné označení, kopie
   tedy zůstane A05. Stejné kusy uvnitř sestavy mají stejné podřízené označení (A05.1 dvakrát), čísla jdou dál
   zleva doprava. Skříň v sestavě a stejná samostatná skříň označení nesdílejí (A05.1 × A01).
5. **Společný sokl a deska sestavy** (A05.S1, S2…) se číslují v rámci sestavy jako dřív: dělají se na míru její
   délce, stejné sestavy je mají stejné. Ruční přepis označení, které patří sestavě, se odmítne.
6. **Nový výpis nábytku** seskupuje podle označení a stavu a sčítá (dřív kus po kusu; bouraný kus zvlášť); hotové výkazy se nemění. Název je
   z první skříně, různé podlaží nebo místnost nechá buňku prázdnou (Revit). Počet v legendě dílců je součet
   za všechny stejné skříně ve výkazu.
7. **Starší projekt** se sjednotí při první změně nábytku (vývojová fáze, bez převodu souboru).
8. **(2026-12-27, nálezy)** Shodu určují jen materiály a tloušťky, které skříň používá (sklo u skříně bez skla ne).
   Stejné sestavy sečtené ve výpisu mají počet u názvu („Linka (2×)“), sloupec Počet dál sčítá jen kusy. List
   pojmenovaný po výkresu kusu jde po přečíslování za ním, vlastní název listu zůstane.

## Popiska nábytku v kolečku (2026-12-22, schváleno 2026-12-22)

Zadání uživatele 2026-12-22: „popiska nabytku bude kolecko a v nem text. odkazova cara se udela automaticky pokud
se s popiskou odjede mimo skrin ale bude se dat vypnout. az bude editor popisek tak se bude dat menit pozadovana
velikost na vykrese“. Mění I1c body 6 a 8. Schváleno v náhledu, sloučeno do `main` 2026-12-22,
scéna `?ukazka=popiska-nabytku`. Bez přepínače (vzhled kresby a formát dat), SCHEMA 143, bez převodu.

Akceptační list:

1. Nová popiska = kolečko s označením (A01) na středu kusu, text na střed, bez čáry; pero a barva přes funkci
   grafiky, velikost pevná na papíře (jako okna O01).
2. Nevejde-li se text, kolečko se zvětší; text nikdy nevyčnívá.
3. Střed kolečka mimo obrys kusu = čára od okraje kolečka k obrysu kusu; po návratu zmizí. Platí i pro natočený
   kus a kus ve skupině, v půdorysu, řezu i pohledu.
4. Čáru jde vypnout a zapnout v info boxu (i pro víc popisek) a příkazem `draft.update` › `leader`; vypnutá
   zůstane i po posunu.
5. Popiska jde s kusem; po změně označení se text přepíše; stejné skříně mají stejnou popisku.
6. Posun, kopie, Zpět, skupiny, výkresový list a tisk jako dřív.
7. Další údaje jsou v řádcích vedle kolečka, označení v kolečku.
8. Velikost je na jednom místě jako údaj (`FURNITURE_TAG_SIZE`), zatím bez ovládání.

Popisky oken, dveří, stěn, skladeb a ruční popisky 2D kresby se nemění.

### Rozhodl Code (Popiska v kolečku, schváleno 2026-12-22)

1. **Kolečko 8 mm** na papíře, text podle výšky písma popisky (výchozí 2,5 mm). Velikost převezme editor popisek.
2. **Čára** míří na střed kusu a končí na jeho obrysu, bez šipky a tečky (jako popiska okna). V řezu a pohledu je
   obrysem obrys průmětu kusu.
3. **Podklad kolečka zakryje kresbu pod ním** (dvířka, police), jinak v pohledu nešlo označení přečíst.
4. **Označení je v kolečku vždy**, vypnout ho nejde. Řádky dalších údajů jsou na straně odvrácené od kusu.
5. **Popiska jde s kusem** (dřív zůstala stát – Revit s kusem posouvá). Kopie kusu i s popiskou: nová popiska patří
   kopii. Smazaný kus nechá kolečko s posledním označením bez čáry.
6. **„Kus popisku už má“ se posuzuje v každém výkresu zvlášť** (Revit Tag All Not Tagged): popiska v půdorysu
   nebrání popisce v pohledu. *Popsat všechen nábytek* proto funguje i v okně řezu a pohledu.
7. **Nástroj Popiska:** druhý klik v kusu položí kolečko na střed, mimo kus na místo kliku. V řezu a pohledu na
   skříni dál píše text dílce (I1 bod 3); kolečko skříně tam dá *Přidat popisku*.
8. **Kolečka nad sebou** (horní a dolní skříňka v půdorysu) se sama nerozestupují; odtáhni je a čára se objeví.

## Čísla za sebou (2026-12-22, schváleno 2026-12-22)

Zadání uživatele 2026-12-22: „kdyz mam nybytek ve vykresu, tak po kliknuti na popsat nabytek se mi skrine popisou
za sebou to znamena A01, A02 …, bez ohledu na to co maji v knihovne za oznaceni typu“. Mění I1c body 1, 3 a 8.
Schváleno ve stejném náhledu, scéna `?ukazka=popiska-nabytku`, formát dat zůstává SCHEMA 143.

Akceptační list:

1. Skříně vložené na přeskáčku, i z knihovny a po smazání některých: *Popsat nábytek* (místnost, podlaží, řez /
   pohled) je očísluje bez mezer podle polohy. Stejné skříně mají jedno číslo (A01, A01, A02). Jeden krok Zpět
   vrátí čísla i popisky.
2. Pořadí: podlaží odspodu, místnosti podle čísla, v místnosti po řadách. Řada u stěny jde zleva doprava při
   pohledu na čela, i když mají skříně různou hloubku; další řady po směru hodin od levého horního rohu, volně
   stojící kusy nakonec. V řezu a pohledu zleva doprava.
3. Kus, který popisku na některém výkrese už má, si číslo nechá, stejně tak ručně zapsané označení (K1 i A12).
   Nové kusy dostanou další volná čísla v pořadí polohy; nepopsaný kus mimo oblast ustoupí.
4. *Přečíslovat nábytek* vedle Popsat (`furniture.renumberMarks`): vše v pořadí z bodu 2 včetně sestav, ručně
   zapsaná označení nechá, popisky se přepíšou, jeden krok Zpět.
5. Sestava má jedno číslo a její kusy podřízená (A05.1, A05.2), v lince do L a ostrůvku po řadách
   (`navrh-nozky.md` Rozhodl Code 35 a 36, sokl a ostrůvek schváleno 2026-12-22). Volné předměty stejně ve své řadě N.
6. Výpis nábytku a popisky ukazují totéž; do knihovny se čísla projektu neukládají a z knihovny se nepřebírají.
7. AI dělá totéž stejnými příkazy.

### Rozhodl Code (Čísla za sebou, schváleno 2026-12-22)

1. **Řada** = kusy se stejným směrem čel a společnou rovinou zad (do 150 mm) nebo čel (do 50 mm). U stěny stojí
   řada, jejíž některý kus má záda do 300 mm od líce místnosti. Volně stojící se čtou shora dolů, zleva doprava.
2. **Horní a dolní skříňky u téže stěny** jsou jedna řada: nad sebou jde dřív spodní.
3. **Místnost bez čísla** jde až za očíslovanými, kusy mimo místnosti na konci podlaží.
4. **Více stejných skříní** zaujme místo té, která je v pořadí první. Má-li popisku nebo ruční označení jedna
   z nich, drží číslo celá skupina.
5. **Kus, který ustoupí**, dostane nejmenší číslo, které po popisovaných zbude. *Popsat* v jedné místnosti tak
   začne od A01, pokud A01 nedrží popsaný kus jinde.
6. **Přečíslovat platí pro celý projekt** (i pro kusy s popiskou), proto je u podlaží a v řezu / pohledu, ne v info boxu
   místnosti. *Přidat popisku* vybranému kusu číslo nemění.
7. **Ruční označení** je údaj kusu (`manualMark`), sdílí ho všechny stejné skříně. Vymazané pole *Označení* =
   zase automaticky, u všech stejných skříní. Skříň, která se úpravou odliší, shodne s jinou skříní (převezme
   její číslo) nebo vstoupí do sestavy, ruční označení ztratí.
8. **Skupiny:** nové číslo se nepočítá jako úprava obsahu skupiny, instance zůstanou propojené. Volný předmět
   v instanci si číslo nechá i po úpravě jiné instance.

## Editor popisek P1 a P2 (2026-12-22, schváleno uživatelem 2026-12-22)

Schválil uživatel 2026-12-22: `navrh-editor-popisek.md` a `maketa-editor-popisek.md`. Hotové P1 a P2: schváleno uživatelem 2026-12-22 („Schvaluji oboje“),
sloučeno z `nahledy/popisky`,
scéna `?ukazka=popisky`. Bez přepínače (formát dat), SCHEMA 145, bez převodu. P3–P5 (okna, dveře, stěny, řezy)
čekají.

Akceptační list: `navrh-editor-popisek.md` 8.1, P1 1–6 (testy `label/label.test.ts`) a P2 1–3
(e2e `popisky-editor.spec.ts`). Mění „Popiska nábytku v kolečku“ body 3, 7 a 8: rozhoduje **celá** popiska, řádky a
velikost má typ.

### Rozhodl Code (Editor popisek, k potvrzení)

1. **Vlastní typ platí kusu, ne jedné popisce:** `label.setType`, `label.add` s typem i *Nový typ z tohoto…* změní
   popisky kusu na všech výkresech a nová popiska typ převezme. Plyne z „všude stejná“ (návrh 10); maketa I2
   psala „jen tahle popiska“.
2. **Výchozí Kolečko** má výplň „Barva papíru“ a čáru bez zakončení, maketa ukazuje „bez výplně“ a tečku. Jinak by se
   změnily schválené výkresy i zlaté snímky a pod označením by prosvítala kresba. Obojí jde v typu přepnout.
3. **Velikost** 8 mm dává písmo 2,5 mm (poměr 3,2) a mění se spolu; vlastní výška písma se při změně velikosti
   přepočte stejným poměrem. U poličky a textu bez tvaru se nastavuje rovnou výška písma.
4. **Dlouhé označení** zvětší kolečko do 1,35násobku, pak se protáhne do oválu.
5. **Řádek vedle tvaru** umí data a AI. V okně se nabídne jen tam, kde už je (maketa má v / pod).
6. **Zámek popisky drží polohu a čáru;** typ se změní i zamčené.
7. **Tečka** končí ve středu kusu, šipka a nic na jeho obrysu. Popiska smazaného kusu nechá poslední text.
8. **„Pohledy“** u hromadného dopadu = výkresy, ve kterých popisky leží (půdorys podlaží, řez, pohled).
9. **Typy se nepřenášejí** s *Převzít nastavení* ani schránkou, to je P4. Vložená popiska s typem, který cílový
   projekt nemá, dostane jeho výchozí typ. Podmínka *Popsat jen když* a jednou za označení je P5.
10. **Náhled** kreslí skutečný půdorys kolem kusu, proto jsou vidět i dvířka a stěna podle stylu. Tažení v náhledu
    ani výběr kusu se do projektu neukládají.
11. **Zrušená vazba** nechá text, který byl vidět, na jednom řádku („A01 – 600 × 560“).
12. **Seznam typů:** výchozí první, ostatní podle abecedy.

## Dočasné kóty nábytku (2026-12-22, schváleno a zapnuto natrvalo 2026-12-22)

Zadání uživatele 2026-12-22: „vsiml jsem si jedne veci u skrini jsou docasne koty a u ostatniho nabytku nejsou, chci
je vsude“. Uživatel po náhledu 2026-12-22: „schvaluji docasne koty plus jejich pridani i k ostatnim prvkum“.
Scéna `?ukazka=docasne-koty`, formát dat beze změny. Základy 20 a 25,
`standard-rucni-kresleni.md` 2.6. Jádro `packages/core/src/furniture-dims/`, web `interaction/furniture-temp.ts`.

Akceptační list:

1. Vybraný jeden kus (skříň, stůl na míru, předmět každé šablony, zařizovací předmět, spotřebič, vlastní šablona,
   pracovní deska, sestava jako celek i jeden její kus přes Tab) ukáže odstupy na čtyři strany.
2. Měří se k nejbližšímu líci stěny nebo sousednímu nábytku, i když kryje jen část strany; křídla dveří, značky a kóty
   ne. Kus natočený o 45° měří kolmo na své strany.
3. Stolek 1 500 mm od pohovky, klik na číslo, 400, Enter → stolek je 400 od pohovky, pohovka stojí; Esc nic, jeden
   krok Zpět. U sestavy se posune celá i s deskou.
4. Tiskárna na stole měří k hranám desky; 100 vlevo ji posune a zůstane na desce, hodnota přes protější hranu se odmítne.
5. Kóty jsou vidět při tažení i u náhledu nástrojů Předmět a Skříň.
6. Víc kusů = žádná kóta; kus u stěny nemá kótu 0 ani kótu skrz stěnu; číslo uhne popisce a úchopům.
7. AI: `furniture.tempDimensions` a `furniture.setDistance`, stejný výsledek jako klik na číslo.

### Rozhodl Code (Dočasné kóty nábytku) – schváleno uživatelem 2026-12-22

1. **Odstup = o kolik jde kus posunout, než narazí** (po celé šířce strany, ne jen ze středu). Čára leží ve
   společné šířce kusu a souseda.
2. **0 je povolená hodnota** = přirazit ke stěně nebo k sousedovi.
3. **Soused jen ve stejné výšce:** horní skříňka nad stolem se přeskočí.
4. **Zasunutý kus** (židle pod stolem) souseda, se kterým se překrývá víc než 5 mm, přeskočí a měří za něj.
5. **Sestava** má osy prvního kusu a měří se i s přesahem pracovní desky.
6. **Spotřebič v přihrádce a společný díl sestavy** odstupy ukážou, přepis čísla vysvětlí, že se posouvá skříň
   nebo sestava.
7. **Kolečko „trvalá kóta“ není:** trvalá kóta dnes umí jen dílce skříně, k předmětům, stolům jako celku a sestavám ne.

## Dočasné kóty trámu, sloupku a schodiště (2026-12-22, schváleno a zapnuto natrvalo 2026-12-22)

Zadání uživatele 2026-12-22: „schvaluji docasne koty plus jejich pridani i k ostatnim prvkum podle tveho navrhu“ –
první etapa; po náhledu „docasne koty jsou OK“. Scéna `?ukazka=docasne-koty-prvky`, formát dat beze změny. Společný výpočet
`packages/core/src/temp-dims/`, prvky `element-dims/`, web `interaction/element-temp.ts` a `gap-view.ts`.

Akceptační list:

1. Krokev 1 000 mm od sousední, klik na číslo, 900, Enter → krokev je 900 od sousední, ta stojí, výška konců krokve se
   nezmění; Esc nic, jeden krok Zpět. Krajní krokev a vaznice měří k líci stěny.
2. Sloupek měří ve dvou směrech: osově k dalšímu sloupku, jinak k líci stěny; přepis ho posune jen v tom směru.
3. Šikmý trám měří kolmo na svou osu k rovnoběžnému trámu, bez něj k nejbližšímu místu stěny.
4. Trám s vazbou se posune a hláška řekne, co se změnilo: zrušená vazba na zeď, střechu nebo krokve, přizpůsobené pásky
   a sloupky, zámek trámu z generátoru. Zamčená trvalá kóta posun odmítne.
5. Schodiště měří obrysem ke stěnám, jinému schodišti, sloupku a nábytku; přepis posune celé i s otvorem ve stropě,
   zábradlím a kótami; 0 ho přirazí.
6. Víc vybraných, zamčená nebo skrytá vrstva a schodiště vybrané z podlaží nad ním kótu nemají.
7. Kóty jsou vidět při tažení i u náhledu nástrojů Trám (osa, sloupek) a Schodiště.
8. AI: `element.tempDimensions` a `element.setDistance`, stejný výsledek jako klik na číslo.

### Rozhodl Code (Dočasné kóty trámu, sloupku a schodiště) – schváleno uživatelem 2026-12-22

1. **Trám a sloupek se měří od osy** (střed průřezu) k ose rovnoběžného trámu nebo sloupku; ke stěně od osy k líci. Tak se
   kótuje výkres krovu a tak měří Revit nosníky a sloupy. Osy na sebe dát nejde, proto 0 program nepřijme.
2. **Soused trámu je nejbližší rovnoběžný trám** podlaží bez ohledu na výšku. Přiložené trámy (kleština u krokve, pásek
   v ose vaznice) se přeskočí, konec kolmé příčky taky.
3. **Podél osy trám kótu nemá** – délku a konce řeší úchopy.
4. **Pravidla posunu jsou stejná jako u tažení** (STAV-krov, „Kóty řídí polohu trámů“): vazba na zeď nebo jiné trámy se
   posunem zruší, trám z generátoru se zamkne. Program to neodmítá, jen řekne.
5. **Schodiště má světlou vzdálenost obrysu stupňů a podest**, ne konstrukce ani zábradlí. Zeď v zrcadle se neměří.
   Nábytek se počítá, jen když je ve výšce stupňů (skříňka pod vyšším ramenem nevadí).
6. **Nábytek k sloupku a schodišti neměří** – schválené chování nábytku se neměnilo.
7. **Kolečko „trvalá kóta“ není**, stejně jako u nábytku.

## Dočasné kóty dalších prvků (2026-12-22, schváleno a zapnuto natrvalo)

Druhá etapa zadání uživatele 2026-12-22 „jejich pridani i k ostatnim prvkum podle tveho navrhu“. Výchozí commit `02cf621eb`.
Scéna `?ukazka=docasne-koty-prvky-2`, formát dat beze změny. Stejný výpočet, vzhled, přepis i
příkaz jako první etapa (`temp-dims/`, `element-dims/`, `element.setDistance`).

Akceptační list:

1. Vpusť jde vybrat klikem na značku a táhnout; měří osově ve dvou směrech k atice, k hraně střechy nebo otvoru a k další
   vpusti. Přepis ji posune jen v tom směru, spád se přepočte; mimo střechu ji program nepustí.
2. Svítidlo na stropě měří osově ve dvou směrech k lícům stěn a k dalšímu svítidlu v řadě.
3. Zásuvka na stěně měří jen po stěně, od osy k rohu, k ostění otvoru a k ose sousedního prvku na témže líci; přepis ji
   posune po stěně, výška zůstane.
4. Střešní okno měří v rovině střechy: do stran k okraji roviny a k sousednímu oknu nebo vikýři, po sklonu k okapu a ke
   hřebeni. Přepis platí ve skutečné délce po sklonu; okno zůstane v rovině a výška spodní hrany se dopočte.
5. Vikýř měří jen podél okapu a přepis ho posune celý s čelem, bočnicemi, střechou i otvorem. Obecná kóta otvor vikýře
   neposune.
6. Volné zábradlí měří kolmo od osy nejdelšího úseku ke stěně, hraně desky nebo otvoru; přepis posune celou trasu.
   Zábradlí na schodišti a na hraně desky kótu nemá.
7. Víc vybraných, zamčená nebo skrytá vrstva kótu nemají. Kóty jsou vidět při tažení i u náhledu nástrojů. 0 od osy
   program nepřijme, okno a vikýř 0 přirazí.
8. AI: `element.tempDimensions` a `element.setDistance` se stejným výsledkem jako klik na číslo.

### Rozhodl Code (Dočasné kóty dalších prvků) – k potvrzení

1. **Vpusť a elektro prvek se měří od osy** (tak se kótují ve výkresu střechy i elektra a tak je bere Revit). Na 0 je
   program nedá.
2. **Směry vpusti určuje nejdelší hrana střechy.** Stěny, které končí pod střechou, se neměří; atika ano.
3. **Další svítidlo nebo vpusť se počítá do řady**, když leží nejvýš 100 mm vedle osy měření.
4. **Prvek na obloukové stěně kótu nemá**, délka po oblouku by se na stavbě neměřila.
5. **Střešní okno a vikýř mají skutečnou délku v rovině střechy**, od stavebního otvoru (vikýř od bočnic) k okraji střechy
   včetně přesahu. V půdorysu je proto číslo po sklonu větší než nakreslená vzdálenost. Ke krokvím se neměří, na to
   je „Do pole mezi krokve“.
6. **Vikýř ukáže kótu, ať klikneš na kterýkoli jeho díl.** Odemčený ručně upravený díl se měří sám za sebe. Odstup čela od
   okapu je v info boxu.
7. **Zábradlí se řídí nejdelším úsekem**, protože program úsek vybrat neumí. Trasa, která má i úsek na schodišti nebo na
   hraně desky, kótu nemá.
8. **Vpusť jde nově vybrat klikem**, rámečkem i Tab; info box má typ, DN, „Vybrat desku“ a Smazat.
9. **Stisk na značce prvku bere prvek, ne čáru kóty** (kóta od osy jde jejím středem). Platí i pro trám a sloupek.
10. **Kolečko „trvalá kóta“ není**, stejně jako v první etapě.
11. **Dvě opravy navíc:** bod 9 u trámu a sloupku, a otvor vikýře nemá obecnou kótu obrysu, protože její
    přepis vytáhl otvor zpod vikýře. Vpusti na kopii podlaží nově patří novému podlaží.

## Editor popisek P3 – okna a dveře (2026-12-22, schváleno)

Scéna `?ukazka=popisky-okna`. Formát dat 147 spolu s osazením předmětů, bez převodu.
Zlaté snímky beze změny.

Akceptační list: `navrh-editor-popisek.md` 8.1, P3 1–4. 1 = zlatý snímek `okna-popisky`; 2–4 =
`window/label-types.test.ts`; okno editoru, info box a šířky = e2e `popisky-okna.spec.ts`; AI =
`scenario-window-tags.test.ts`.

| Maketa (obrázky 8, 9, 10) | Program |
| --- | --- |
| Skupiny Okna a Dveře v seznamu, obrázek, „výchozí · teď skryté“ | shodné |
| Náhled na O01 Okno · 1500 × 1500, venku / uvnitř, věta o čáře | shodné; okolí kreslí skutečný půdorys |
| Dveře: text podél čáry, „Stojí v ose dveří, posunout nejde“ | shodné |
| Dveře bez sekce Odkazová čára, „podél dveří“ v souhrnu písma | shodné (typ jen v ose dveří) |
| Nový typ pro Nábytek / Okno / Dveře / Stěnu | bez Stěny (P4) |
| „popiska v ose dveří · výchozí“ vedle názvu | shodné |
| Další ▾ › Nastavit jako výchozí | u dveří dvě volby: v ose dveří, před dveřmi |
| Karta pole | navíc *Tisíce* 1970 / 1 970 (návrh 9/6) |

### Rozhodl Code (Editor popisek P3, k potvrzení)

1. **Jeden kus smí mít jiný typ** (zadání P3; návrh kap. 7 měl u oken a dveří jen výchozí). Leží u výplně otvoru
   a jde s kopií. U dveří zvlášť pro každé místo; příkaz bez `place` myslí osu dveří.
2. **Dveře mají dvě místa** a dva výchozí typy: v ose (*Šířka / výška*) a před dveřmi (*Kolečko*). Natočení podél dveří
   určuje místo, ne typ. Jiný tvar než polička stojí v ose za stěnou a čáru nemá.
3. **Velikost kolečka** oken a dveří určuje typ (8 mm), už ne „Popis“ ve velikostech na papíře.
4. **Čára okna** vede do středu rámu jako dosud a zmizí, jen když popiska leží na otvoru.
5. **Čísla oken a dveří** mají v popisce mezeru v tisících jako dosud (1 970), nábytek ne; jde změnit u pole.
6. **Řez a pohled:** viz P5.
7. **Průchod** = šířka otvoru bez zárubní, stejné číslo jako dosud v ose dveří; pole je ve výkazu i v popisce, u oken
   prázdné. Střešní okna mají ve výkazu Označení, popisku zatím nemají.
8. **Starší projekt** dostane typy oken a dveří bez převodu; vložený kus s neznámým typem má výchozí typ.
9. **Projekt bez oken nebo dveří** ukáže v náhledu vzorový kus ve stěně.
10. **Info box** má jen výběr typu, odkaz do editoru a čáru kusu. Vzhled panelu okna se jinak neměnil (čeká na návrh).

## Editor popisek P4 – stěny a přenos (2026-12-22, schváleno uživatelem 2026-12-22)

Scéna `?ukazka=popisky-steny`. Formát dat 148 (společně s vlastními díly nábytku), bez převodu. Zlaté snímky dosavadních scén beze změny.

| Akceptační list (`navrh-editor-popisek.md` 8.1, P4) | Test |
| --- | --- |
| 1 kroužek S1 beze změny, `{Značka}` / `{Tloušťka}` = S1 / 300 | zlaté snímky, `tag/wall-label.test.ts` |
| 2 Převzít nastavení, balíček zobrazení | `standards/label-types.test.ts`, `style/package-labels.test.ts` |
| 2 schránka: skříň, okno, dveře, stěna | `clipboard/label-types.test.ts` |
| 3 vypnutá větev Popisky nábytku nechá volné texty | `view/label-layer.test.ts` |
| Editor, info box, šířky | e2e `popisky-steny.spec.ts` |
| Příkazy a dotazy pro AI, Zpět jedním krokem | `ai/scenario-wall-tags.test.ts` |

Maketa vlastní obrázek stěny nemá; vzorem jsou obrázky 1, 8 a 10.

| Maketa | Program |
| --- | --- |
| Skupina Stěny v seznamu, obrázek S1, „výchozí · 4 popisky“ | shodné |
| Nový typ pro Nábytek / Okno / Dveře / Stěnu | shodné |
| Náhled na skutečném kusu, Zvětšeně / Na výkrese 1 : 50 | shodné; „S1 Zdivo 300 · 300 mm“, bez stěny vzorová |
| „popiska stěny · výchozí“ vedle názvu | shodné |
| Věta v náhledu | „Stojí u líce, posunout nejde“ |
| Sekce Obsah, Tvar a velikost, Písmo, čára a výplň | shodné |
| Sekce Odkazová čára | u stěn není (návrh 3.5: stěna nikdy) |
| Info box: typ s obrázkem, nabídka, Upravit typ… | shodné s okny; v sekci Popis pod polohou značky |

### Rozhodl Code (Editor popisek P4) – schváleno uživatelem 2026-12-22

1. **Velikost kroužku** určuje typ (6,25 mm), už ne „Popis“ ve velikostech na papíře – stejně jako u oken (P3/3).
   Projekt s vlastní velikostí Popisu ji nastaví v typu.
2. **Vyšší popiska** se odsune celá před líc stěny, aby do ní řádky pod kroužkem nezasahovaly. Čáru nemá, posouvá se jen
   příkazem jako dosud.
3. **Klik na značku** vybere její stěnu, jako u okna.
4. **Součinitel U** je orientační, z odporů vrstev (Rsi 0,13, Rse 0,04). Prázdný je bez λ, u víc výškových pásů a proměnné
   tloušťky. Materiál jádra a U jsou i ve výkazu stěn, ale jen na vybrání; výchozí výkaz se nezměnil.
5. **Vložení do jiného projektu:** s prvkem jde jen jeho vlastní typ, jinak platí výchozí typ cílového projektu. Stejný
   typ se nezdvojí, jiný stejného názvu je „(2)“. Stěna si vezme i značku; kopie uvnitř projektu značku dál nedělá.
6. **Převzít nastavení:** typy popisek se při stejném názvu přepíšou (návrh 3.8). Výchozí typy jsou v obecných nastaveních.
7. **Balíček zobrazení:** *nahradit* přepíše typy i výchozí, *ponechat obě* přidá jen odlišné jako „(2)“.
8. **Vrstva se jmenuje „Popisky nábytku“**, protože „Nábytek“ už ve stromu je. Značky a popisy stěn ve větvi Popisky jsou.
   Popisky oken a dveří dál zapíná styl pohledu, vlastní vrstvu nemají. Starší projekt větev nedostane (bez převodu).

## Editor popisek P5 – řezy, pohledy, podmínka, přepis označení (schváleno uživatelem 23. 12. 2026)

Scéna `?ukazka=popisky-rezy`. Formát dat 152 (posun popisky ve výkrese), bez převodu. Dosavadní zlaté
snímky beze změny.

| Akceptační list | Test |
| --- | --- |
| 1 nábytek v řezu = půdorys (text, typ, velikost, čára) | `section-label/furniture.test.ts` |
| 2 okna, dveře, stěny; výchozí vypnuté | `section-label/section-label.test.ts` |
| 3 zakryté ne, uhnutí, posun drží prvku | tamtéž, e2e `popisky-rezy.spec.ts` |
| 4 podmínka, podruhé nic, jednou za označení | `section-label/furniture.test.ts`, e2e |
| 5 dvojklik přepíše označení | tamtéž, e2e |
| 6 výkres a PDF ve vrstvě Popisky | `section-label.test.ts`, `samples/popisky-rezy-sample.test.ts` |
| 7 AI | `ai/scenario-section-labels.test.ts` |

### Rozhodl Code (Editor popisek P5, schváleno uživatelem 23. 12. 2026)

1. **Výchozí vypnuté.** Revit kreslí popisky v každém pohledu zvlášť a přidává je příkaz Tag All, Archicad půdorysné
   značky v řezu nekreslí vůbec. Český předpis pro popisky oken v pohledu jsem nenašel (neověřeno); označení v kroužku
   podle výpisu výplní je běžné.
2. **Místo:** okno a dveře zepředu na středu (Revit), řezané okno vedle vnějšího líce s čarou, stěna vedle líce, u kterého
   stojí její značka v půdorysu. Typ stěny je podle značky v půdorysu, jinak výchozí.
3. **Viditelnost:** prvek se popíše, když je vidět aspoň čtvrtina jeho obrysu. Zakrytý kus nábytku popisku nekreslí,
   v souboru zůstává.
4. **Popiska uhne** textům, kótám a jiným popiskám nahoru nebo dolů; ručně posunutá zůstane, kam ji dáš.
5. **Posun** platí jen v tom výkrese. Dveře mají v pohledu dvě místa jako v půdorysu; štítek Dveře zapíná označení (D01),
   šířku / výšku zapíná Nastavení zobrazení.
6. **Hromadné popsání** bere seznam podmínek, platit musí všechny. Jen skříně = *Druh je atyp*. Podmínka na označení
   kusy nepřečísluje.
7. **Dvojklik na značku stěny** mění značku typu, tedy všechny stěny typu. U oken, dveří a nábytku prázdné
   označení vrátí číslo podle pořadí, značka stěny prázdná být nesmí.
8. **Mimo P5:** rozvinuté pohledy místnosti, 3D pohledy na výkrese, střešní okna.
9. **Podklad** (doplněno při zapnutí podle PDF): popiska okna a dveří s obrysem má v řezu a pohledu vždy bílý podklad, i když
   typ výplň nemá; O03 na sloupku jinak nešlo přečíst. Půdorys beze změny.
