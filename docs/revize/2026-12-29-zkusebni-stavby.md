# Zkušební stavby 2026-12-29

Vymyšlené stavby postavené v programu jen myší a klávesnicí (vývojová verze z `main`, okno 1600 × 900 a
1366 × 768). Čísla nálezů „stavba-pořadí“ jsou i v názvech testů.

## Stavba 1: rodinný dům 10 × 8 m

### Ručně spočítané míry (před stavbou)

Vnější líc 10 000 × 8 000, stěny 300, konstrukční výška 3 000, uvnitř 9 400 × 7 400. Nosná zeď 300 mezi x = 5 500
a 5 800, příčky 125 v pravé části na y = 3 000–3 125 a 5 700–5 825 (počátek = levý dolní vnější roh).

| Místnost 1.NP | Výpočet | m² |
| --- | --- | --- |
| Obývací pokoj | 5 200 × 7 400 | 38,48 |
| Pokoj | 3 900 × 2 700 | 10,53 |
| Hala | 3 900 × 2 575 | 10,04 |
| Koupelna | 3 900 × 1 875 | 7,31 |

Střecha 40°, hřeben podél delší strany: výška hřebene nad okapní hranou v líci zdi 4 000 × tg 40° = 3 356,4 mm;
plocha bez přesahů 2 × 10 000 × 4 000 / cos 40° = 104,43 m².

### Porovnání na konci

| Co | Ručně | Program |
| --- | --- | --- |
| Místnosti 1.NP | 38,48 / 10,53 / 10,04 / 7,31 | stejné v půdorysu i ve výpisu |
| Ložnice 2.01 bez schodiště | 38,48 − 5,88 = 32,60 | 32,60 |
| Střecha bez přesahů / s přesahem 500 | 104,43 / 129,23 | 104,44 / 129,24 (výkaz sčítá zaokrouhlené roviny 2 × 52,22 a 2 × 64,62) |
| Hřeben, spodek v řezu | +9,356 v líci zdi | řez B +9,343 (rovina v y = 4 500, ne v hřebeni) |
| Součet řetězu kót | 10 000 × 8 000 | stejné |
| Po změně zdí na 465 mm | 35,60 / 9,47 / 9,62 / 6,39 | stejné |
| Po posunu nosné zdi o 200 | 39,96 / 9,99 / 9,53 / 6,94 | stejné |
| Uložit a otevřít soubor | – | model shodný, liší se jen ID kopie projektu |

### Prošlo

Přesné míry přes dočasné kóty, desky a podlahy podle stěn a místností, Duplikovat podlaží, schodiště s otvorem
ve stropu i podlaze, sedlová střecha na 2 kliky, štíty připojené ke střeše, řezy, obnova neuložené práce, Zpět a
Znovu (model po Zpět přesně stejný), smazání stěny s okny a návrat, přerušený nástroj přes přepnutí podlaží, výška
podlaží 3 000 → 3 300 (schodiště, střecha i otvor se přizpůsobily), kóta přepsaná na 1 800 změnila okno, výkazy
oken, dveří, stěn, desek a střech, výkres A3 s půdorysem a řezem na 4 kliky, PDF 420 × 297 mm.

### Opravené chyby

| Č. | Co bylo špatně | Kde je oprava |
| --- | --- | --- |
| 1-1 | Obdélník stěn nebral zvolenou referenční čáru | `7a996787d`, v `main` |
| 1-2 | V kopii podlaží ztratily podlahy vazbu na místnost | `eb3017775`, v `main` |
| 1-3 | Základová deska změněná na typ stropu zůstala základová | `5d44ca2bb`, v `main` |
| 1-4 | Nepravdivá hláška při mazání prázdného podlaží | `06ee398bb`, v `main` |
| 1-5 | Vložit na jiné podlaží: kopie padla o 20 mm vedle | `ebe852b65`, v `main` |
| 1-6 | Místnosti vložené do 2.NP dostaly číslo 3.01 | `0c6779e1c`, v `main` |
| 1-7 | Schodiště čárou: zbylý jediný stupeň nešlo dokreslit, klik do podesty mlčel | `af8b02b48`, v `main` |
| 1-9 | Po změně tloušťky stěn se řada kót rozpadla do schodů | `628995c62`, v `main` |
| 1-11 | Na tmavém podkladu zůstaly šipky řezů (a jiné plné značky) černé, skoro neviditelné | `347aad937`, v `main` |
| 1-12 | Hláška „nevejde se“ u okna neříkala, co překáží a o kolik | `4b0770f7d`, v `main` |
| 1-13 | Delete na řádku podlaží v Obsahu nic neudělal a mlčel (Ctrl+A a Delete opraveno dřív, `1e7061865`) | `c1d994f10`, v `main` |
| 1-14 | Po otevření souboru byly řetězce kót za okrajem; Home dál přibližuje na stěny | `ace84711a`, v `main` |
| 1-8 | Krátké kóty v řadě se v 1 : 100 kryly, celková kóta byla jen 4,5 mm za řetězem | **čeká na schválení**, `nahledy/kresba-stavby` |
| 1-10 | Fasáda přes dvě podlaží měla čáru v úrovni podlahy | **čeká na schválení**, `nahledy/kresba-stavby` |

Nálezy 1-8 a 1-10 mění výchozí vzhled kresby (60 a 74 zlatých snímků), proto nejdou do `main` samy. Nález 1-8 byl
omylem krátce v `auto/`; stažen dřív, než ho vlak vzal, v `main` nebyl.

### Otevřené

- **Nízká:** podlaží, k němuž zespodu sahají vršky stěn, nejde smazat (rozhodnutí uživatele, `STAV-podlazi.md`).
- **Nízká:** značky řezů A a B padnou na řetězce kót, uživatel je musí odsunout.
- **K posouzení (`kontrola-vystupu`, předáno):** výkaz stěn odečítá strop z objemu, ale ne z čisté plochy.
- Po zesílení zdí schodiště zůstane na místě a zasahuje do zdi (stejně jako v Revitu).

### Kde to zdržovalo

Celkem asi 260 kliků a 300 kláves včetně omylů a opakovaných zkoušek. Nejvíc: rozmístění kót a čísel, umístění
schodiště ke zdi (posun dočasnou kótou) a hledání, proč okno „nevejde se“.

## Stavba 2: rekonstrukce bytu v cihlovém domě

### Ručně spočítané míry (před stavbou)

Vnější líc 9 000 × 7 000, stávající zdi 450, uvnitř 8 100 × 6 100 (x 450–8 550, y 450–6 550). Stávající příčka A
150 svislá x = 4 500–4 650, stávající příčka B 150 vodorovná y = 3 500–3 650 v pravé části. Příčka B se bourá, nová
příčka C 100 stojí na y = 2 450–2 550, v koupelně je přizdívka 150 u východní zdi (x = 8 400–8 550).

| Místnost | Výpočet | m² |
| --- | --- | --- |
| Stávající: obývací pokoj | 4 050 × 6 100 | 24,71 |
| Stávající: pokoj dole vpravo | 3 900 × 3 050 | 11,90 |
| Stávající: pokoj nahoře vpravo | 3 900 × 2 900 | 11,31 |
| Nový: koupelna s přizdívkou | 3 750 × 2 000 | 7,50 |
| Nový: kuchyň | 3 900 × 4 000 | 15,60 |

### Opravené chyby

| Č. | Co bylo špatně | Kde je oprava |
| --- | --- | --- |
| 2-2 | V pohledu „Stávající stav“ se nová místnost nebo stěna založila neviditelně a program mlčel; další kliknutí ji zdvojilo | `b256a34ec`, v `main` (hláška) |
| 2-4 | Plocha 24,705 m² byla v panelu, na kartě a u kurzoru 24,70, ve výkresu 24,71 | `fea396ac9`, v `main` (všude jedno zaokrouhlení z jádra) |
| 2-5 | Hotové místnosti nešel změnit stav; místnost zaniklá přestavbou se v novém stavu kreslila přes novou. Po označení „bourání“ se celá vybarvila žlutě jako bouraná hmota | `eeaaac712`, v `main` (volba Stav v info boxu, bez žluté výplně prostoru) |
| 2-8 | Příčka, která v dané fázi nestojí, nechávala výřez 10 mm v omítce sousední stěny: obvod místnosti 15,82 místo 15,80 m | `nahledy/kresba-stavby` ke schválení (mění otisky 6 ukázek o výřez 15 mm) |
| 2-9 | Dočasná kóta nové příčky měřila k bourané příčce, kterou pohled Nový stav nekreslí | `8e9edd142`, v `main` |
| 2-11 | Bubliny asi 40 nástrojů ukazovaly návod pro AI s názvy parametrů, u desky přes 1 000 znaků | `ae554ba72`, v `main` (jedna věta pro člověka, délku a slova hlídá test) |

### Otevřené

- **2-1, nízká, k rozhodnutí:** ve stylu Studie není mezi novou přizdívkou a stávající zdí stejného materiálu žádná
  čára, vidět je jen vnitřní líc. Ve stylu Projekt ji naznačí vrstva omítky.
- **2-3, návrh k rozhodnutí:** Revit dává novému prvku fázi pohledu. Tady platí samostatná volba „Stav nových prvků“
  (schváleno 2026-11-26), takže se musí přepínat zvlášť.
- **2-6, střední, cizí oblast (předáno session `revize-novinek`):** zařizovací předmět nemá volbu stavu při vkládání
  ani v panelu a tiše převezme stav naposledy použitý u stěn. Zopakování: stěna se stavem Stávající, pak vložit vanu.
- **2-7, střední, cizí oblast (předáno session `revize-novinek`):** svítidlo v nové kuchyni se přichytí na střed
  bourané místnosti (6 600; 5 100 místo 6 600; 4 550). `electro/place-at.ts`: stěny se stavem bourání se přeskočí,
  místnosti ne.
- **2-10, nízká, k rozhodnutí:** místnost se stavem „stávající“ ukazuje i v pohledu Nový stav plochu před přestavbou.
  Když se její velikost mění, musí být stará „bourání“ a nová zvlášť (popsáno v nápovědě). Revit to řeší stejně.
- **2-12, střední, chybějící funkce:** legenda bouraných a nových konstrukcí (žlutá čárkovaně, červená) v programu
  není. Na výkres bourání se musí nakreslit ručně.
- **2-13, nízká, k rozhodnutí:** Výpis místností bez filtru sečte starý i nový stav (71,02 místo 47,81 m²). Se
  zaškrtnutým stavem *stávající* a *nový* je součet správný, ale nic na to neupozorní.

### Porovnání na konci

| Co | Ručně | Program |
| --- | --- | --- |
| Stávající místnosti | 24,71 / 11,90 / 11,31 | stejné v půdorysu, panelu i výpisu |
| Nový stav | 24,71 / 7,50 / 15,60, celkem 47,81 | stejné v půdorysu, výpisu i PDF |
| Obvod kuchyně | 15,80 m | 15,82 m, příčina a oprava 2-8 |
| Po posunu příčky C o 100 mm | 7,88 / 15,21 | 7,88 / 15,21 |

### Co prošlo

- Všech šest fází v půdorysu, 3D ve fázi Vše a Nový stav, zazdívka bouraných dveří se kreslí sama.
- Posun příčky vzal s sebou umyvadlo a vanu; Zpět a Znovu vrátí totéž, i po změně typu 100 → 150.
- Smazání příčky se třemi dveřmi a vypínačem ohlásí zaniklý elektro prvek, Zpět vrátí vše.
- Přerušená stěna (Esc, přepnutí nástroje) po sobě nic nenechá.
- Výkres A3 s bouráním, novým stavem, legendou skladeb a výpisem, PDF, tmavý vzhled a okno 1366 × 768.
- Uložený soubor se po otevření liší jen číslem kopie projektu; řez kuchyní a koupelnou ve fázi Nový stav.
- Obnovení po znovunačtení stránky beze ztráty, převod formátu 195 → 196 zachoval všechna data.

### Kde to zdržovalo

Asi 105 kliků. Nejvíc: přepínání stavu nových prvků zvlášť od fáze pohledu, po každé skříňce návrat z jejího editoru
do půdorysu, hledání filtru výpisu (panel vlevo odkazuje na okno výkazu, otevírá ho ozubené kolo).

## Stavba 3: podkroví s valbovou střechou a vikýřem

### Ručně spočítané míry (před stavbou)

Vnější líc 12 000 × 9 000, stěny 300, podkroví na +3,000, nadezdívka 1 000. Valbová střecha 40°, referenční čára ve
vnějším líci zdi na výšce 1 000 nad podlahou, přesah 500 vodorovně. Vikýř pultový šířky 4 000 na jižní straně.

| Co | Výpočet | Výsledek |
| --- | --- | --- |
| Hřeben nad referenční čarou | 4 500 × tg 40° | 3 775,9 mm |
| Délka hřebene | 12 000 − 9 000 | 3 000 mm |
| Plocha střechy bez přesahu / s přesahem | 108 / cos 40°; 130 / cos 40° | 140,98 / 169,70 m² |
| Podlaha podkroví | 11 400 × 8 400 | 95,76 m² |
| Výška 1,30 m pod skladbou | 300 / tg 40° od vnějšího líce; podhled je o 18,3 mm svisle níž | 379 mm, tj. 79 mm od vnitřního líce |
| Plocha s výškou aspoň 1,30 m | 95,76 − 3,12 (pruh 79 mm po obvodu) | 92,64 m² |

První ruční výpočet hranice 1,30 m nepočítal s podhledem pod krokvemi (vyšlo 57,5 mm a 93,49 m²); tabulka je opravená.

### Porovnání na konci

| Co | Ručně | Program |
| --- | --- | --- |
| Plocha střechy s přesahem | 169,70 m² | 169,70 m² |
| Hřeben (referenční rovina) | +4,000 + 3,776 | +7,776 |
| Plocha podkroví od 1,30 m | 92,64 m² | 92,64 m² (před opravou 3-2 o 7,74 m² méně) |
| Po rozdělení příčkou | 27,37 / 64,45 m² | stejné v půdorysu i PDF |
| Světlost mezi zdmi v řezu A | 9 000 − 2 × 300 | kóta 8 400 |
| Vrch desky po spodek kleštin | 6 000 − 2 850 | kóta 3 150 |

### Opravené chyby

| Č. | Co bylo špatně | Kde je oprava |
| --- | --- | --- |
| 3-1 | Hláška poradila největší šířku vikýře, která pak neprošla | `dd601ce52`, v `main` |
| 3-2 | **Vysoká:** vikýř se stropem nad výškou místnosti ubral svůj otvor z plochy (7,74 m²) a objemu podkroví (asi 23 m³) | `4ad858901`, v `main` |
| 3-4 | Po změně sklonu zůstalo střešní okno přes hřeben a vikýř mimo rovinu bez upozornění | `6f07c6e90`, v `main` (hláška a nález v Kontrole) |
| 3-5 | „4 rovin“, „1 vaznic“ v průvodci krovem a na kartě | `a8318adb2`, v `main` |
| 3-6 | Krov vytvořený až po vikýři neměl krokve vikýře (61 místo 69) | `9ca24b0ab`, v `main` |
| 3-7 | V pohledu chyběla svislá hrana střechy vikýře, když pod ní stála příčka | `fec3c9793`, v `main` |
| 3-8 | **Vysoká:** tah za střechu vikýře posunul jen ji; čelo, okna i otvor zůstaly stát a program nic neřekl | `8f1205c42`, v `main` (posune se celý vikýř, `STAV-vikyr.md` 31) |

### Otevřené

- **3-3, střední, k rozhodnutí:** kleštiny z průvodce krovem končí v místě vikýře volně v otvoru, krokev tam není.
  Zopakování: sklon 40°, vikýř 4 000, kleštiny ve výšce 3 080, řez vikýřem. Návrh: kleštinu vynechat, nebo ji
  dotáhnout k výměně.
- **3-9, nízká:** náhled nástroje Vikýř jen zčervená, důvod řekne až kliknutí.
- **3-10, nízká:** smazání střechy vezme i vikýř, střešní okna a krov bez hlášky (Zpět vrátí vše, Revit také mlčí).
- **3-11, nízká:** s krovem v půdorysu překrývají krokve vikýř; vybere se jen za obrys jeho střechy.

### Co prošlo

- Sklon 40° → 45° a Zpět (model totožný), 20° s hláškami, šířka vikýře 5 000 (upozornění) a 9 000 (odmítnuto s mezí).
- Smazání střechy, Zpět a Znovu; posun vikýře o 500 mm s krovem a okny, o 1 000 mm odmítnut, protože by přešel nároží.
- Řezy A, B, C, čtyři pohledy a 3D ve Studii i Projektu, tmavý vzhled v okně 1366 × 768, bez chyb v konzoli.
- Popis skladby střechy v řezu (7 vrstev), výkres A3 s půdorysem, řezem a pohledem, PDF 420 × 297 mm.
- Uložený soubor se po otevření liší jen číslem kopie projektu.

### Kde to zdržovalo

Asi 190 kliků a 300 kláves včetně opakovaných zkoušek. Nejvíc: výběr vikýře pod krokvemi (3-11), hledání místa pro
široký vikýř ve valbě (3-1, 3-9) a zadání popisu skladby, které se ukončuje jen Enterem nebo dvojklikem.

## Stavba 4: přístavba ke stávajícímu domu s bouráním

Stávající dům 8 000 × 6 000 (zdivo 300), přístavba 4 000 × 6 000 (obvodová zateplená 465), dvě podlaží po 3 000.
Ve společné zdi 1.NP vybouráno 3 000 mm, nad otvorem IPE 200 na dvou sloupcích Jekl 100/100/5. Strop ŽB 250, balkon
3 000 × 1 200, venkovní podesta 1 200 × 1 500 a tři stupně. Výkres A2: dva půdorysy, řez, pohled a tři tabulky.

### Porovnání na konci

| Co | Ručně | Program |
| --- | --- | --- |
| Místnosti 2.NP | 7 400 × 5 400 = 39,96; 3 535 × 5 070 = 17,92 m² | stejné |
| Propojené 1.NP | 39,96 + 17,92 + 0,3 × 3,0 = 58,78 m² | 58,78 v půdorysu, výpisu i PDF |
| 1.NP po posunu východní zdi o 500 | 61,32 m² | 61,32 |
| Světlá výška 1.NP | 3 000 − 150 − 260 (strop i s omítkou 10) = 2 590 | 2 590 |
| Kóty jižní a východní zdi | 8 000 + 4 000; 6 000 | součty řetězů sedí |
| Zateplené stěny, délka | 2 × (3 767,5 + 5 535 + 3 767,5) = 26,14 m | 26,16: výkaz sčítá zaokrouhlené řádky (dřívější rozhodnutí) |
| Zdivo 300 bez bourané části | 50,60 m | **53,60**, nález 4-12 |
| Sloupky | 2 × 2 550 (od nosné desky na −150) = 5,10 m | 5,10 |
| Průvlak | 3,30 m | 3,30 |

### Opravené chyby

| Č. | Co bylo špatně | Kde je oprava |
| --- | --- | --- |
| 4-1 | Bourat část: délku nešlo napsat | `b6b776003`, v `main` |
| 4-2 | Panel stěny říkal opačnou stranu tloušťky | `b6b776003`, v `main` |
| 4-3 | Deska podle stěn nešla po vnějším líci přes zdi různé tloušťky a zbytky vybourané zdi | `8eb0db65b`, v `main` |
| 4-4 | Rámeček výběru začatý v místnosti posunul desku pod ní | `b23b677ba`, v `main` |
| 4-5 | Konec schodišťového ramene se nechytal na hranu desky | `2529649b4`, v `main` |
| 4-7 | Okno vložené myší mělo polohu na zlomky milimetru (kóty 2 097,2) | `da38ff6b2`, v `main` |
| 4-8 | Ve výkresu bourání visely kóty nových zdí ve vzduchu | `00215d5ff`, v `main` |
| 4-9 | Na výkresu nefungovalo Home ani Z, spodní lišta přibližovala skrytý půdorys a po změně formátu list přetekl | `4769ede06`, v `main` |
| 4-10 | Výkres s půdorysy a tabulkou se jmenoval „Výkaz stěn“ | `282b3f092`, v `main` |
| 4-11 | Nová kresba nebo tabulka se položila přes titulek jiné kresby, nebo ji překryl její vlastní širší titulek | v `main` |

### Otevřené

- **4-12, střední, předáno kontrole výstupů:** výchozí Výkaz stěn přičte bourané stěny a neukáže to.
  Zopakování: část stěny označit jako bouranou a dát Výkaz stěn na výkres.
- **4-6, nízká, k rozhodnutí (vzhled):** čelo stropu na nezateplené zdi je ve 3D vidět jako šedý pás, v pohledu chybí.
- **4-13, nízká:** v 1 : 100 se kryje popis ramene schodů s popisem dveří a písmeno řezu s kótou. Příklad: venkovní
  dveře s podestou, řez skrz ně a kóta východní zdi.

### Návrhy (neprogramováno)

- Nový řez by mohl převzít fázi z půdorysu, ze kterého vznikl. Řez zůstal na „Vše“ a kreslil vybouranou zeď jako
  stojící; všiml jsem si toho až v PDF.
- Příkaz na sloučení rozdělené stěny; při bourání části ukázat už u prvního kliku vzdálenost od konce stěny.
- Home v půdorysu bere jen stěny, venkovní schody a podesta zůstanou mimo okno (dnes záměr, pokyn 2026-12-28).
- Volbu Stav stěny dát v panelu výš.
- 4-13: popis ramene odsouvat od popisu dveří sám. Změnil by hotové výkresy; dnes jde popis odtáhnout myší.

### Co prošlo

- Změna typu 465 → 330, posun zdi s dveřmi, smazání zdi s okny, přerušený nástroj; všude Zpět a Znovu.
- Přepsání kóty 1 739 na 1 740 posunulo jen okno O01, Zpět a Znovu sedí.
- Fáze Bourací, Plánovaný, Srovnávací a Vše v půdorysu, Plánovaný v řezu; Studie i Projekt; čtyři pohledy a 3D.
- Tmavý vzhled půdorysu, řezu a výkresu; výkres i v okně 1366 × 768. Tmavé 3D a pohledy jsem u této stavby neprošel.
- PDF s odečítanými díly na nasazeném webu (ukázka `tvary3d`, 4 řezy a 3D): otvory jsou, konzole čistá.
- PDF A2 s tabulkami; po otevření uloženého souboru se model lišil jen úpravami provedenými po kontrolním výpisu.

### Kde to zdržovalo

Asi 315 kliků a 310 kláves i s opakováním. Nejvíc: nástup venkovních schodů kolmo na dveře (bez pomocné čáry snadno
o 10 mm šikmo), klikání mimo plátno do panelu Obsah a fáze, která se nastavuje v každém pohledu zvlášť.

## Stavba 5: interiér bytu

Vnější líc 8 600 × 4 600, zdivo 300, příčka 125, výška 3 000. Obývací pokoj s linkou do L (3 000 a 2 378), vestavěná
skříň s posuvnými dveřmi, čalouněný panel; koupelna se sprchou, WC a umyvadlem na předstěně 200 × 1 200, obkladem,
zrcadlem a podhledem 2 600 se svítidly. Zásuvky a vypínače. Devět listů s výkresem linky, skříně, obkladu a podhledu.

### Porovnání na konci

| Co | Ručně | Program |
| --- | --- | --- |
| 1.01 | 5 275 × 4 000 = 21,10 m²; obvod 18,55; objem 63,30 | stejné |
| 1.02 | 2 600 × 4 000 − 0,2 × 3,1 = 9,78 m²; obvod 13,20 | stejné |
| 1.02 po přepsání kóty 2 600 na 2 800 | 10,58 m² | 10,58 |
| 1.02 s příčkou 150 | 2 575 × 4 000 − 0,62 = 9,68 m² | 9,68 |
| Malba nad obkladem 1.02 | 13,2 × 0,5 = 6,60 m² | 6,60 |
| Stěny 1.01 | 55,65 m² | 55,66 (zaokrouhlení řádků) |
| Obklad 1.02 | 27,72 + 0,62 (horní plocha předstěny) = 28,34 m² | výkaz povrchů 28,34, výkaz dlaždic 26,63 |
| Kóty jižní zdi | 300 + 1 250 + 900 + 1 400 + 900 + 825 + 125 + 2 600 + 300 = 8 600 | stejné |
| Linka, řetěz výšek | 862 + 38 + 550 + 720 = 2 170 | stejné |
| Skříň A02 | boky 650 × 2 600, příčka 2 484, záda 1 964 × 2 520 | stejné |

Obklad se ve dvou výkazech liší záměrně: výkaz povrchů otvory do 4 m² neodečítá, výkaz dlaždic bere čistou plochu.

### Opravené chyby

| Č. | Co bylo špatně | Kde je oprava |
| --- | --- | --- |
| 5-1 až 5-6 | Pracovní deska do L: hloubka jen 578, cizí obrys a natočení ve výkresu kusu, varná deska a dřez mimo osu skříňky, nejasný Spoj na pokos | `254fe0836`, v `main` |
| 5-8 | Nábytek u předstěny stál v ní, zrcadlo nad ní viselo na jejím líci | `fc707424d`, v `main` |
| 5-9 | Zrcadlo na desce zůstalo po změně hloubky ve vzduchu | `d08fcc56f`, v `main` |
| 5-10 | První umyvadlo mělo U2, protože U1 vzala úchytka; stejně sprcha a pračka | `c3df85576`, v `main` |
| 5-11, 5-12 | Digestoř stála v líci skříněk a chyběla ve výkresu linky | `f9e8cc506`, v `main` |
| 5-13 | Tažení do prázdna v seznamu výkresů nic neudělalo | `c6f9c1ff9`, v `main` |
| 5-14 | Řez linkou do L kótoval i odříznuté rameno desky | `b76a34767`, v `main` |
| 5-15 | Výkres koupelny se založil na A3 a přetekl | `b76a34767`, v `main` |
| 5-16 | Výkres kusu založený ze sady Elektro měl nábytek šedě | `b76a34767`, v `main` |
| 5-17 | „Umístit na výkresy“ u kusovníku selhalo beze slova: dlouhý popis čalounění roztáhl tabulku přes A0 a okna Výkaz a Situace neukazovala hlášky | `2895a281f`, v `main` |
| 5-18 | Řez vedený částí místnosti kreslil čárkovaně i linku za koncem čáry řezu | `8c125a9ec`, v `main` |

### Otevřené

- **Nízká, předáno podhledům:** výkres podhledů kreslí předstěnu vysokou 1 200 jako proříznutou zeď.
- **5-7, střední, k návrhu:** linka do L nemá rohovou skříňku. Dvířka v rohu zakryje druhé rameno a program to neřekne;
  každá vložená linka přidá skříňku pod dřez i do druhého ramene.
- **Nízká:** list s výpisem místností a třemi dalšími tabulkami na A3 se nevejde, program to jen ohlásí.
- **Nízká:** kusovník nábytku má výchozích 17 sloupců a zabere dva listy A0.

### Návrhy (neprogramováno)

- Samostatné zrcadlo na stěnu; dnes vede cesta přes Šatní desku. Hledání „panel“ v Nový kus nábytku nic nenajde.
- Zrcadlo, nábytek a zásuvky ve výkresu obkladu (patří k neschválenému výkresu místnosti).
- Celková výška ve výkresu linky (2 170) nepočítá komín digestoře (2 256).

### Co prošlo

- Přepsání kóty, změna typu příčky, tři kroky Zpět a Znovu; obklad, předstěna, sprcha i umyvadlo se posunuly se zdí.
- Uložený a znovu otevřený soubor je shodný do posledního znaku.
- PDF sedmi listů (A1 až A3), půdorys a 3D v tmavém vzhledu v okně 1366 × 768.

### Kde to zdržovalo

326 kliků a 356 kláves i s opakováním. Nejvíc: linka do L (dvě linky, dvě desky, spoj), hledání zrcadla a listy, které
nešly založit přetažením.

## Stavba 6: dům ve svahu

Vnější líc 9 000 × 7 000, zdivo 300. 1.PP −2,800, 1.NP ±0,000, plochá střecha s atikou 700, spád 2 % ke vpusti uprostřed.
Terén z bodů ve sklonu 30 %, základové pasy 600 s odskokem 250, venkovní schody 13 stupňů s podestou. Situace C.3
s odstupy a vodovodní přípojkou. Pět listů, PDF, IFC. Parcely jsou z veřejné mapy, čísla sem schválně nepíšu.

### Porovnání na konci

| Co | Ručně | Program |
| --- | --- | --- |
| Místnosti 1.01 a 0.01 | 8 400 × 6 400 = 53,76 m² | stejné, i v IFC |
| 1.01 po posunu zdi o 500 | 56,96 m² | 56,96 |
| 1.01 se stěnami 465 | 8 070 × 6 070 = 48,98 m² | 48,98 |
| Pasy | 30,80 m; beton 9,24 + 2 × 0,09 = 9,42 m³ | stejné, i v IFC |
| Štěrk, podkladní deska | 8,06; 9,45 m³ | stejné |
| Strop, střecha se spádem | 16,38; 20,751 + klín 2,695 = 23,446 m³ | stejné |
| Stěny | 57,332 m³ | stejné |
| Povrch střechy u atiky v řezu | +3,250 (3 200 × 2 %) | +3,250 |
| Terén u domu | −2,800 a −0,700 | stejné v řezu, pohledech i 3D |
| Venkovní schody | 13 × 161,5 = 2 100 | stejné |
| Objem místností v IFC | 150,528; 128,486 m³ | stejné |

### Opravené chyby

| Č. | Co bylo špatně | Kde je oprava |
| --- | --- | --- |
| 6-1 | Změna výšky suterénu posunula ±0,000 místo podlahy suterénu | `5864e2a94`, v `main` |
| 6-2 | Info box při vkládání ze schránky ukazoval anglické „paste“ | `bfd51e74b`, v `main` |
| 6-3 | Vpusť, přepad, střešní okno a vikýř vložené myší měly polohu na zlomky milimetru | `bfd51e74b`, v `main` |
| 6-4 | Nastavení nástroje Schodiště hlásilo střet, než se schodiště někam položilo | `1d8e3b59d`, v `main` |
| 6-5 | V pohledech a za rovinou řezu chybělo oplechování atiky, nejvyšší bod byl o 19 mm níž | `006b45ff0`, v `main` |
| 6-6 | Odstup v situaci se měřil od vzdálenějšího rohu (34,07 místo 27,57 m); kótu měla i strana, kterou dům překračuje | `44169d412`, v `main` |
| 6-7 | Domeček v řezu a pohledu ořízl značky podlaží na krajích okna | `db3ff9fe5`, v `main` |
| 6-8 | Podlaha 1.NP kreslená obdélníkem se navázala na stěny 1.PP a po posunu zdi 1.NP zůstala na místě | `67dc07580`, v `main` |

Oprava 6-8 platí pro nově nakreslené podlahy. Dřívější podlaha, která se zdí nejde, zůstane navázaná na zdi pod sebou,
dokud se nenakreslí znovu.

### Otevřené

- **Střední:** export IFC vynechá střešní vpusti a neřekne to. Zopakování: střecha s vpustí, Soubor ▸ Exportovat IFC.
- **Střední, patří k neschváleným základům Z5:** základy neberou vložený terén. Hloubku měří dál od −0,300, rozvinutý pas
  kreslí upravený terén rovně a píše „Až bude v projektu terén…“, i když v něm je.
- **Nízká:** odstupy se neukážou, když dům neleží na řešeném pozemku, a program neřekne proč.
- **Nízká:** nová situace bez podkladů se otevře přiblížená přímo na dům, takže barva vyplní celé okno; venkovní schody
  v situaci chybí.
- **Nízká:** výškovou kótu nejvyššího bodu odsunou venkovní schody v jižním pohledu daleko od domu.
- **Nízká:** výpis vpustí ukazuje „bez typu“; sítě z technické mapy jsou v tmavém vzhledu slabě vidět.

### Návrhy (neprogramováno)

- Export do DXF: program DXF jen načítá, takže tuhle část zadání nešlo vyzkoušet.
- Průvodce terénem: napsat přesné souřadnice počátku domu, dnes jde jen přetáhnout.
- Oplechování atiky ve výkazu klempířských prvků (dnes je prázdný).
- Vlastní pozemek bez stažení z katastru (patří k neschválené situaci S5).

### Co prošlo

- Odskok pasů, terén v řezu a čtyřech pohledech, vrstevnice, délka přípojky 37,5 m a pozemky, přes které vede.
- Posun zdi s okny a změna typu všech čtyř zdí, Zpět a Znovu; uložený a znovu otevřený soubor je shodný.
- Listy C.3 (A2) a 01 až 04 (A3) v PDF. V IFC sedí podlaží, stěny, otvory, schody, terén i poloha v S-JTSK.
  Soubor jsem četl jako text, v jiném programu jsem ho neotevřel.
- Tmavý vzhled řezu, pohledu, 3D, situace a výkresu v okně 1366 × 768, bez chyb v konzoli.

### Kde to zdržovalo

234 kliků a 301 kláves i s opakováním. Nejvíc: čára obrysu ploché střechy (nabízí vnitřní i vnější líc) a hledání, proč
situace neukazuje odstupy.

## Stavba 7: elektro a koupelny v domě o dvou podlažích

Vnější líc 9 000 × 7 000, stěny 300, dvě podlaží (druhé vzniklo příkazem Duplikovat). Přístroje v rámečcích, spínání ze dvou míst,
svítidla, rozvaděč hlavní a podružný, zařizovací předměty, předstěny. Dva výkresy A3 s legendou a PDF.

### Porovnání na konci

| Co | Ručně | Program |
| --- | --- | --- |
| Elektro 1.NP + 2.NP | 31 + 24 = 55 ks | 55, stejné v legendě |
| Zásuvky, dvojzásuvky, zásuvka + data | 16 + 4 + 1 | stejné, osy 300 a 1 050 |
| Zásuvky linky, vývod 3f | 2 (osa 1 150) + 1 | stejné |
| Spínače č. 1, 5, 6 | 4 + 2 + 4 | stejné, osa 1 050 |
| Svítidla | 6 přisazených, 2 závěsná, 2 liniová, 2 nástěnná, 1 venkovní | stejné |
| Rozvaděče, ventilátory, hlásiče, termostat, videotelefon | 2 + 2 + 2 + 1 + 1 | stejné |
| Zařizovací předměty | 12 | 12 |
| Listy PDF | 2 × 420 × 297 mm | stejné |

### Opravené chyby

| Č. | Co bylo špatně | Kde je oprava |
| --- | --- | --- |
| 7-1 | Přístroj výš než horní hrana nízké předstěny se osadil na předstěnu, visel tedy ve vzduchu před zdí | `b8ac5de51`, v `main` |
| 7-3 | Nápověda dole na výkrese a ve výkazu patřila půdorysu; text nad výkazem neříkal, kde je nastavení | `19be130e3`, `842ee468b`, v `main` |
| 7-4 | V Organizátoru zůstal po umístění výběr, další tažení neslo i pohledy, které už na listu jsou | `19be130e3`, v `main` |
| 7-7 | Po odchodu z výkresu ukazovala lišta přiblížení výkresu, dokud se nepohnula myš | `7b7601e36`, v `main` |

### Otevřené

- **Nízká, předáno Kontrole výstupů (7-2, 7-5):** nový výkaz se jmenuje „Nový výkaz“ a nejde myší omezit na podlaží, i když to
  panel slibuje; volba „Neodečítat otvory“ je i u elektra.
- **Nízká, vzhled (7-6):** svítidlo přichycené na střed místnosti leží na jejím popisku, v malé chodbě i na popiskách dveří.

### Návrhy (neprogramováno)

- Křížový přepínač č. 7 v knihovně chybí, takže spínání ze tří míst nejde nakreslit.
- Okruhy, vazba vypínač – svítidlo, vlastní sestava rámečku a značky v legendě (neschválené E2b až E2e).

### Co prošlo

- 12× Zpět a Znovu dá totožný model. Obnova po znovunačtení stránky zachovala všechny prvky i předměty.
- Schodiště jsem tu nemodeloval (prošlo ve stavbě 1) a uložený soubor znovu neotevíral.

### Kde to zdržovalo

Asi 260 kliků a 120 kláves. Nejvíc: osazování přístrojů po jednom.

## Stavba 8: pozdní změny v hotovém domě

Dům ze stavby 1 s výkresem, kótami, výkazy, schodištěm, krovem (59 trámů), komodou a 9 prvky elektra. Po každé změně
jsem porovnal všechny místnosti, řady kót, výkazy, počty prvků a kontrolu s ručním výpočtem.

### Porovnání na konci

| Změna | Ručně | Program |
| --- | --- | --- |
| 1.NP 3 000 → 3 150 | 2.NP na +3,150; výška místností 2 590 → 2 740 | stejné |
| Nosná zeď o 400 v obou podlažích | 1.01 5 600 × 7 400 = 41,44; 1.02 až 1.04 9,45; 9,01; 6,56 m² | stejné |
| Obvod 300 → 465 | 1.01 5 435 × 7 070 = 38,43; 8,45; 8,59; 5,70 m² | stejné |
| Strop, kterým projde zateplení 150 | 19,347 − 5,31 × 0,26 = 17,967 m³ | 17,967 |
| Šest oken 1 500 → 1 800 | otvory + 2,70 m²; kóty 465, 885, 1 800, 650, 300, 1 000, 1 800, 400, 1 800, 435, 465 | stejné v obou podlažích |
| Zrušená příčka hala – koupelna | 3 335 × 4 410 = 14,71 m²; 335 + 900 + 1 450 za sebou v řadě kót | stejné |
| Nové podlaží mezi 1.NP a 2.NP | 2.NP +3,150, dřívější 2.NP je 3.NP na +6,300, hřeben o 3 150 výš (+13,062) | stejné |
| Otočení o 15° | délky, plochy, kóty a výkazy beze změny | beze změny |
| Přečíslování 2.01 až 2.04 na 3.01 až 3.04 | jen čísla | jen čísla |

### Opravené chyby

| Č. | Co bylo špatně | Kde je oprava |
| --- | --- | --- |
| 8-1 | Přepnutá sada neplatila pro podlaží, které zrovna nebylo otevřené | `b82137791` |
| 8-2 | Kontrola neviděla nábytek ve zdi, když zeď měla okna: brala jen nejdelší kus zdi mezi otvory. Totéž u schodiště | `b4f5aaaa9` |
| 8-3 | „Zkontrolovat celý model“ psalo „Model je v pořádku“, i když na podlaží varování byla | `f84e24510` |
| 8-4 | Po zrušení příčky se podlaha spojené místnosti počítala ve výkazu dvakrát (77,78 místo 62,54 m²) a prostor měl barvu nadbytečné místnosti | `009008641`, `f939d1843` |

Text „stupně 1–NaN“ v kolizi schodiště se stěnou opravila Revize novinek.

### Otevřené

- **Střední, k rozhodnutí (8-5):** značky řezů patří všem podlažím. Kdo otáčí nebo posouvá dům po podlažích přes Ctrl+A,
  otočí řezy tolikrát, kolik je podlaží (30° místo 15°), a řez jde stěnami šikmo. Obejde se to vyjmutím značek z výběru
  přes Shift. Chování jsem neměnil.
- **Nízká (8-6):** Ctrl+A bere jen to, co je v sadě vidět. Stropní svítidlo skryté v sadě Studie zůstalo při otočení na místě.
- **Nízká:** řez na výkrese po vložení podlaží přerostl horní okraj listu a program na to neupozorní. Opraveno ve stavbě 9 (9-6).
- **Nízká:** po smazání nadbytečné místnosti zůstane její podlaha ležet na druhé a výkaz ji zase počítá. Program při zrušení
  příčky řekne, ať se smaže i podlaha; kontrola dvě podlahy na sobě nehledá.

### Návrhy (neprogramováno)

- Příkaz Otočit nebo Posunout celý dům, tedy všechna podlaží i řezy jedním krokem.
- Přečíslování místností najednou; dnes se číslo přepisuje u každé zvlášť.
- Tlačítko opravy u skříně ve zdi: posun umí program spočítat, v panelu Kontrola ale chybí.

### Co prošlo

- Kóty, popisky, řezy, elektro na stěnách i komoda šly s domem, nic neosiřelo, kontrola modelu je prázdná.
- Zeď se dveřmi, které by po posunu vyčnívaly, program neposunul a řekl o kolik (50 mm). Se zrušenou příčkou ohlásil
  i zaniklý vypínač.
- Schodiště po zesílení zdi zůstalo na místě a jeho kontrola hlásí zásah 165 mm.
- Devět kroků Zpět vrátí stav před nimi, devět Znovu dá totožný model a uložený soubor se s ním shoduje. Dřívější změny
  (výška, zeď, typ, okna) jsem přes Zpět neprošel: stránka se mezitím načetla znovu a historie tím skončila.
- Z výkresů jsem prošel list 01 a řez A; řez B, pohledy a PDF po změnách doplnila
  stavba 9 (`2026-12-30-vykresy.md`).

### Kde to zdržovalo

Asi 205 kliků a 200 kláves i s opakováním. Nejvíc: výběr stěn a místností pod krovem, kde klik trefí krokev nebo střechu.

## Nálezy předané z jiných kontrol (2026-12-29)

- Bok vikýře zabíral ve 3D prostor dvakrát (ukázka `vikyr` 0,536 místo 0,421 m³) – opraveno v `capPrisms`.
- Otvor v ploché střeše se spádem 3D nevyřízlo (21,333 místo 20,973 m³) – opraveno, i otvor přes hřbet a přes kraj.
- Otvor nad schodištěm v pootočeném domě: opravil už commit `84d12a6d4`. Ověřeno na 756 kombinacích tvaru, výšky,
  šířky a úhlu a na otočeném ukázkovém domě: rohy, počet otvorů i kóty zůstávají.
- Zrcadlení samotného schodiště: otvor, který vyjede zpod části stropu, ztratí hranu a kóta k ní zanikne. To je
  správně, chyběla ale hláška – opraveno.
