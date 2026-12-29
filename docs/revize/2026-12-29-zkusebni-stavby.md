# Zkušební stavby 2026-12-29

Tři vymyšlené stavby postavené v programu jen myší a klávesnicí (vývojová verze z `main`, okno 1600 × 900 a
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
| 1-6 | Místnosti vložené do 2.NP dostaly číslo 3.01 | `auto/pruchod-stavbou` |
| 1-7 | Schodiště čárou: zbylý jediný stupeň nešlo dokreslit, klik do podesty mlčel | `auto/pruchod-stavbou` |
| 1-9 | Po změně tloušťky stěn se řada kót rozpadla do schodů | `auto/pruchod-stavbou` |
| 1-11 | Na tmavém podkladu zůstaly šipky řezů (a jiné plné značky) černé, skoro neviditelné | `auto/pruchod-stavbou` |
| 1-8 | Krátké kóty v řadě se v 1 : 100 kryly, celková kóta byla jen 4,5 mm za řetězem | **čeká na schválení**, `nahledy/kresba-stavby` |
| 1-10 | Fasáda přes dvě podlaží měla čáru v úrovni podlahy | **čeká na schválení**, `nahledy/kresba-stavby` |

Nálezy 1-8 a 1-10 mění výchozí vzhled kresby (60 a 74 zlatých snímků), proto nejdou do `main` samy. Nález 1-8 byl
omylem krátce v `auto/`; stažen dřív, než ho vlak vzal, v `main` nebyl.

### Otevřené

- **Nízká:** podlaží, k němuž zespodu sahají vršky stěn, nejde smazat (rozhodnutí uživatele, `STAV-podlazi.md`).
- **Nízká:** hláška „nevejde se“ u okna neříká, o kolik ani co překáží.
- **Nízká:** v Obsahu s kurzorem v seznamu vybere Ctrl+A výkres, ale Delete nic nesmaže a nic neřekne.
- **Nízká:** značky řezů A a B padnou na řetězce kót, uživatel je musí odsunout.
- **Nízká:** po otevření souboru se pohled přizpůsobí stěnám, řetězce kót jsou za okrajem.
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
| 2-2 | V pohledu „Stávající stav“ se nová místnost nebo stěna založila neviditelně a program mlčel; další kliknutí ji zdvojilo | `auto/pruchod-stavbou` (hláška) |
| 2-4 | Plocha 24,705 m² byla v panelu, na kartě a u kurzoru 24,70, ve výkresu 24,71 | `auto/pruchod-stavbou` (všude jedno zaokrouhlení z jádra) |
| 2-5 | Hotové místnosti nešel změnit stav; místnost zaniklá přestavbou se v novém stavu kreslila přes novou. Po označení „bourání“ se celá vybarvila žlutě jako bouraná hmota | `auto/pruchod-stavbou` (volba Stav v info boxu, bez žluté výplně prostoru) |
| 2-8 | Příčka, která v dané fázi nestojí, nechávala výřez 10 mm v omítce sousední stěny: obvod místnosti 15,82 místo 15,80 m | `nahledy/kresba-stavby` ke schválení (mění otisky 6 ukázek o výřez 15 mm) |
| 2-9 | Dočasná kóta nové příčky měřila k bourané příčce, kterou pohled Nový stav nekreslí | `auto/pruchod-stavbou` |
| 2-11 | Bubliny asi 40 nástrojů ukazovaly návod pro AI s názvy parametrů, u desky přes 1 000 znaků | `auto/pruchod-stavbou` (jedna věta pro člověka, délku a slova hlídá test) |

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
| Výška 1,30 m pod krokvemi | 300 / tg 40° od vnějšího líce | 357,5 mm, tj. 57,5 mm od vnitřního |
| Plocha s výškou aspoň 1,30 m bez vikýře | 11 284,9 × 8 284,9 | 93,49 m² |
