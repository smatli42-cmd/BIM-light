# Zkouška novinek po vydání 6 (2. 1. 2027)

Zkoušelo se, co přibylo v `main` od vydání 6: kóty v řezu na vrstvy a šikmou střechu, *Skrýt kategorii*, otočení kresby na
výkresu, obklad čela vikýře u pozednice a hlášení u *Složit zpět na vikýř*. Domy jsou vymyšlené: podkroví 12 × 9 m,
nadezdívka 1 100, sedlo 38°, a dům 13 × 8 m s plochou střechou, dvěma vpustmi a spádem 2 %.

**Výsledek:** sedm chyb opravených s testem, jedna věc k rozhodnutí. Formát dat (211) se neměnil.

**Jak se zkoušelo:** úpravy příkazy z registru, kóty a otočení kresby i myší v prohlížeči v oknech 1600 × 900 a 1024 × 768,
výkres s otočenou a oříznutou kresbou jako PDF. Ve druhém kole přibylo skrytí
kategorie v celé sadě myší v obou oknech a čelo vikýře u pozednice, změřené výpočtem a
pak prohlédnuté ve 3D z obou konců (sklon 5, 20 a 45° a dva vikýře na domě): omítka kryje vatu i pozednici, bez nálezu.

## Opravené chyby

| # | Chyba | Jak se projevila |
|---|---|---|
| 1 | Po otočení směru řezu měřily kóty něco jiného | řada ve stěně 15 / 300 / 150 se změnila na 450 / 300 / 315; kóta na střechu u nesouměrného domu měřila jiné místo |
| 2 | Plochá střecha ve spádu: horní povrch nešel chytit a tloušťka horní vrstvy vyšla špatně | štěrk 50 mm se okótoval jako 4,6; teď 50 / 150 / 260 |
| 3 | Klik přesně na hranici tenké omítky při některých přiblíženích nechytil nic | omítka 15 mm, hranice 7,5 px od líce: ani hranice, ani líc |
| 4 | Ručně umístěný titulek po otočení kresby zajel do kresby nebo od ní odskočil | titulek nad kresbou a titulek na střed |
| 5 | Kóty ke skryté desce zůstaly viset ve vzduchu; stejně trám, schodiště, okno, podhled, základ, nábytek, 2D kresba a stěna skrytá kategorií | teď se nekreslí a po odkrytí se vrátí, v půdorysu, řezu, pohledu i na výkresu |
| 6 | Otočený řez nechal výškové kóty, čáry, šrafy, texty a ořez na listu na původním místě | teď se překlopí vše, dvojí otočení vrátí původní stav |
| 7 | Popis skladby, popiska nábytku a základu a další popisky skrytého prvku se kreslily dál | teď zmizí s prvkem a po odkrytí se vrátí |

Testy: `section-dim/obraceny-rez-spad.test.ts`, `sheet/turn.test.ts`, `interaction/section/tools.test.ts`,
`view/ref-shown.test.ts`, `view/label-shown.test.ts`,
`section/mirror.test.ts`, `wall-roof/plate-cap.test.ts`.

Dřív uložené kóty se při otevření nemění. Kóta z ploché střechy s chybnou tloušťkou se sama neopraví, je třeba ji udělat znovu.

## Ručně × program

| Co | Ručně | Program | |
|---|---|---|---|
| Skladba střechy kolmo na šikminu | 325 | 325 | ✓ |
| Táž skladba svisle a vodorovně | 325 / cos 38° = 412, 325 / sin 38° = 528 | 412, 528 | ✓ |
| Táž skladba po změně sklonu na 30° | vodorovně 650 | 650 | ✓ |
| Stěna 465 po vrstvách | 15 / 300 / 150 | stejně | ✓ i po otočení řezu |
| Štěrk ve spádu na třech místech | 50 | 50 | ✓ po opravě 2 |
| Převýšení spádu 2 % na metr | 20 | 20 | ✓ |

## Souhra

| Úprava | Výsledek |
|---|---|
| Posun řezu, domu s řezem a střechy, změna sklonu, rozdělení stěny, kopie řezu | kóty měří dál správně ✓ |
| Posun samotného domu | kóta od podlahy ke střeše zmizí z kresby, v datech zůstane (v místě kóty už střecha není) |
| Smazání střechy, desky nebo stěny | kóty k nim zmizí, Zpět je vrátí ✓ |
| Skrytá střecha nebo stěna | kóty k ní se nekreslí, po odkrytí se vrátí ✓ |
| Skrytá deska a ostatní druhy prvků | totéž, po opravě 5 ✓ |
| Skrytí kategorie v celé sadě myší, dva řezy | deska i její kóty zmizí v obou, kóta od podlaží zůstane, Zpět je vrátí ✓ |
| Otočený řez s textem a čárou, tlačítkem *Otočit směr* | kresba sedí k domu, text je čitelný, Zpět vrátí původní stav ✓ po opravě 6 |
| Čelo vikýře u pozednice: 8 typů stěn, sklon 5, 20 a 45°, oba konce, obě strany kreslení | obklad končí přesně pod krokvemi, objemy sedí; holé zdivo obklad nemá, takže výplň zůstává vidět ✓ |
| Dva odpojené vikýře na domě bez bočnic i s nimi, jeden s dřevem a omítkou | volné konce kryje obklad, rohy vyplní bočnice ✓ |
| Skrytá kategorie Krov: výkres, kopie řezu i pohledu | na výkresu zmizí, kopie ji drží skrytou ✓ |
| Skrytá kategorie: výkazy a IFC | beze změny, skrytí je jen vzhled pohledu ✓ |
| Otočení 90 / 180 / 270 / 0 s ořezem, titulkem a kótou, kopie výkresu, PDF | střed drží, ořez se otočí s kresbou, čísla kót jsou čitelná, PDF odpovídá ✓ |
| R, šipky v info boxu, nabídka *Otočit* v obou oknech | stejný výsledek, nabídka celá ✓ |
| Odpojit a složit vikýř, i s jinou bočnicí, posunutým čelem a bez bočnice | složí se, nebo napíše „Chybí levá bočnice“ ✓ |
| Zpět a Znovu po zkoušených krocích, uložení a otevření | model stejný, kontrola celistvosti bez nálezu ✓ |

**Soubory z vydání 1 až 6:** automatická kontrola převodů (146 testů) prošla, všechny vzorové projekty se otevřou beze ztráty.
Výkresy z nich jsem okem neporovnával.

## Otočená kresba u kraje listu (návrh, nic se neměnilo)

**Dnes:** kresba se otočí kolem svého středu. Dlouhý nízký řez v rohu listu po otočení přesáhne papír. Stane se to hned
u první kresby na novém listu A3. Program to napíše jen v info boxu výkresu a po exportu, ne při otočení.

**Revit:** pohled na listu má volbu *Rotation on Sheet* (0°, 90° doprava, 90° doleva) a titulek se otáčí s ním
([nápověda](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-754C2012-08C7-430A-A29B-15E4B2FF105D.htm)).
**Archicad:** kresba má kotevní bod (jeden z devíti) a libovolný úhel
([nápověda](https://help.graphisoft.com/AC/20/INT/AC20Help/Appendix_Tools/Appendix_Tools-77.htm)). Zmínku o tom, že by některý
z nich kresbu po otočení sám posunul do rámečku nebo na přesah upozornil, jsem nenašel; v programech jsem to nezkoušel.

**Návrh:** nechat otáčení kolem středu. Když kresba po otočení přesáhne rámeček nebo zajede pod razítko, hned to napsat
s tlačítkem *Posunout do rámečku*. Samo se nic neposune, protože kresby na listu bývají srovnané mezi sebou.

## K rozhodnutí

1. **Otočená kresba u kraje listu.** Doporučuji návrh výše: upozornit hned a nabídnout posun jedním klikem.

Kóty ke skryté desce a otočený řez rozhodl koordinátor 2. 1. 2027, jsou v opravách 5 a 6.

## Postřehy, zatím neřešené

1. Kóta na šikmině se píše na desetiny milimetru (3 029,9). Je to nastavení společné všem kótám sady: vyber kótu a v info
   boxu dej *Kótovací styl… › Desetinná místa*; 0 = celé milimetry.

## Výstup: PDF, uložení a otevření (`main` e39cbea03)

Zkoušelo se na vymyšlených domech s šikmou střechou, vikýřem a podkrovím: řez a půdorys na jednom listu A1 až A3, na šířku
i na výšku, každá kresba jinak otočená, některé oříznuté. **Výsledek:** PDF se shoduje s obrazovkou, soubory drží. Jedna
chyba kresby (zbytek obrysu u pozednice) je stejná na obrazovce i v PDF a čeká na opravu.

| Co | Jak | Výsledek |
|---|---|---|
| Otočení 0 / 90 / 180 / 270, ořez, titulky, kóty, popisky, výplně | 22 listů: body čar, výplní a textů z PDF proti kresbě | vše na svém místě, texty čitelné, nic neuříznuté ✓ |
| Nic navíc v PDF | obráceně: každá čára v PDF proti kresbě | navíc jen přesahy vzoru šraf, které odřízne jejich ořez ✓ |
| Obrazovka × PDF z webu | tři listy i se šrafami, snímek programu přes stránku PDF | shoda; liší se jen vyhlazení nejtenčích čar a drobný text ✓ |
| Skrytá deska, kategorie střech a čára | tři domy | v PDF nejsou, kóty ke skryté desce a střeše také ne ✓ |
| Šedý řez ve Studii | 13 ukázek strojově při 1 000 bodech na palec, čáry uvnitř šedé ve všech ukázkách s řezem | žádná světlá spára ✓, zbytek obrysu viz níže |
| Uložit a otevřít | 24 listů | kresba totožná ✓ |
| Soubor z vydání 6 (formát 210) | 24 listů uložených přímo kódem vydání 6, obě verze jako PDF | Projekt, půdorysy a pohledy beze změny; ve Studii chybí jen čáry uvnitř šedé, které se mazaly záměrně ✓ |

Trvalý test: `packages/mcp/src/pdf-export/all-lines.test.ts` (otočené a oříznuté kresby, skrytá střecha).

**Chyba k opravě v `section/one-tone*.ts` (neopravováno, na souboru pracuje jiná session).** Šedý řez ve Studii, pozednice na
pravé straně domu:

- ukázka `zed-pozednice`, Řez A: nad pozednicí zůstal obrys zdi (8875; 1200)–(8875; 1281) a střechy (8875; 1281)–(9015; 1200).
  Levá strana je čistá až na čárku 2 mm (1385; 1200)–(1387; 1201);
- ukázka `venec`, Řez B: čárka střechy 2 mm (9013; 1201)–(9015; 1200), při silném peru je z ní černý trojúhelník.

**Co program neumí, takže to nešlo zkoušet:**

- **Export DXF neexistuje.** Program DXF jen čte (značky, zaměření). Body zadání o DXF proto zůstávají bez výsledku.
- **Šikmý úhel kresby na listu:** jde jen 0, 90, 180 a 270°, stejně jako *Rotation on Sheet* v Revitu.

**Postřeh:** obrys složený z více čar má v rohu při velkém zvětšení malý zářez (do poloviny tloušťky čáry), na obrazovce
i v PDF stejně. Při tisku 1 : 1 jde o desetiny milimetru.
