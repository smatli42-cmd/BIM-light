# Návrh Elektro, krok 2 (řada E2) – ovládání, sestavy, vazby, okruhy, legenda, 3D

Stav: **návrh 2026-12-17, čeká na schválení uživatelem.** Kód aplikace se tímto dokumentem nemění.
Navazuje na krok 1 (`docs/STAV-elektro.md`, `docs/katalog-elektro.md`) a na zadání koncepce
(`docs/rozhodnuti-koncepce-model-zobrazeni.md`, část 3: „značky + vazby + legenda/tabulka, bez výpočtů“).
Elektro modul z Arditu, podle kterého se mělo ovládání opsat, mezitím zmizel (uživatel: „budeme to muset
udělat sami“) – ovládání je proto navržené **vlastní**, z české praxe, Revitu, Archicadu a DDS-CAD,
a rovnou podle cílového stavu revize rozhraní (`docs/navrh-revize-rozhrani.md`, řada R).

## 0. Shrnutí

- **Dnes:** knihovna 44 typů, značky podle legendy uživatele, sada Elektro a příkazy `electro.*` jsou hotové,
  ale **myší nejde elektro prvek vložit ani vybrat** (na webu se kliknutím na značku nic nestane; prvky
  jsou v `NOT_PICKED`). Vše jde jen přes AI a ukázkové scény.
- **Cíl:** architekt nakreslí výkres elektro vývodů pro RD nebo interiér za jedno odpoledne – vloží
  zásuvky, vypínače a svítidla klikem na stěnu a strop, sestaví rámeček podle sebe, propojí vypínače se
  svítidly (čárkovaný oblouk), rozdělí prvky do okruhů k rozvaděči a na výkres dá legendu a výpis, které
  se počítají samy. Prvky jsou ve 3D a připravené pro IFC.
- **Šest etap E2a–E2f**, celkem ~6–7 pracovních dní, každá funkce za přepínačem `?flags=` s ukázkovou
  scénou a nápovědou. Formát dat mění E2b (sestavy), E2c (vazby) a E2d (okruhy) – každá `SCHEMA_VERSION` +1.
- **Otázka na konci (část 10):** začít E2a hned ve stávající paletě, nebo až po etapách revize R3 a R5.

## 1. Výchozí stav (živý web 2026-12-17, `?ukazka=elektro`, `?ukazka=dum` se sadou Elektro)

| Co | Stav |
|---|---|
| Kresba značek, popisky označení a výšky, odkazová čára, rozvaděč ve skutečné velikosti | hotové, sedí s legendou uživatele |
| Sada Elektro (stavba šedě, elektro barevně po skupinách, styl Elektro 1:50) | hotové |
| Prvek jde se stěnou (posun, tloušťka, rozdělení, smazání) | hotové (`follow.ts`) |
| Příkazy `electro.create / update / move / delete`, `electroType.create / duplicate / update / delete` | hotové, AI je používá |
| Obecné `selection.move / copy`, `element.delete` umí elektro | hotové v jádře (`move-copy.ts`, `delete.ts`) |
| Nástroj v paletě, rychlý výběr typu | **chybí** |
| Výběr klikem / rámečkem, info box vybraného prvku, úchopy | **chybí** (info box má jen nadpis „Elektro prvek“ bez panelu) |
| Rámeček z libovolných komponent | **chybí** (sloty jsou pevné znaky, ne odkazy na typy) |
| Vazby vypínač → svítidla, okruhy, legenda, výpis, 3D, IFC | **chybí** |

## 2. Průzkum praxe

### 2.1 Česká praxe – jak výkres vypadá

Dva druhy výkresu, které BIM-light musí umět oba (liší se jen stylem, model je jeden):

**A. Výkres vývodů architekta / interiérového projektanta** (podklad pro elektrikáře a klienta, RD, byt,
interiér). Na šedém stavebním podkladu barevné značky zásuvek, vypínačů, svítidel a slaboproudu; u značky
výška osy nad čistou podlahou, když se liší od běžné; **vypínač spojený se svítidly, která ovládá,
čárkovaným obloukem** (mezinárodně „switching leg“ – ustálená grafika interiérových výkresů); legenda
značek s výškami a počty kusů v rohu výkresu; často zvlášť výkres svítidel (typ svítidla písmenem A, B, C
a výpis svítidel s výrobkem). Kabelové trasy se nekreslí.

**B. Projekt elektroinstalace (D.1.4 silnoproud / slaboproud, projektant elektro)**. Stejné značky podle
ČSN EN 60617-11 (instalační značky v půdorysu), u přístroje **číslo okruhu** (vývod z rozvaděče RD:
„3“, „Z3“, u spínače číslo řazení 1 / 5 / 6 / 7), svítidla označená písmenem typu; v RD se trasy kabelů
v půdorysu obvykle nekreslí nebo jen schematicky lomenou čarou s označením kabelu (CYKY-J 3×1,5); k tomu
**tabulka okruhů rozvaděče** (číslo okruhu, popis „zásuvky kuchyň“, jistič, kabel) a jednopólové schéma
rozvaděče, technická zpráva a výkaz materiálu. Výpočty (jistič, úbytek napětí, bilance) jsou mimo rozsah
BIM-light ([R] koncepce 3).

**Značení spínačů podle řazení** (učivo i výkresy): č. 1 jednopólový, č. 5 sériový (dvě skupiny svítidel
– lustr, dvě řady), č. 6 střídavý (schodišťový, ovládání ze dvou míst), č. 6 + 7 křížový (ze tří a více
míst). Pro nás z toho plyne: **jeden vypínač může ovládat dvě skupiny** (č. 5) a **jednu skupinu může
ovládat víc vypínačů** (č. 6, č. 7) – vazba musí umět obojí.

**Výšky** (dnes platí ČSN 33 2130 ed. 4, účinná od 1. 1. 2025, nahradila ed. 3): zásuvky obvykle 300 mm
(norma uvádí střed alespoň 200 mm), vypínače 1 050–1 200 mm, zásuvky nad kuchyňskou linkou 1 150–1 250
podle soklu a desky, v koupelně podle zón ČSN 33 2000-7-701 (zóna 1 do 2 250 mm). Výchozí výšky typů
v knihovně (legenda uživatele, potvrzeno 2026-11-28) tomu odpovídají; nic se nemění.

**Zdroje a jejich mezery:** učební texty o řazení spínačů, články o výškách a ČSN 33 2130 ed. 4 (tzb-info),
nápověda Revitu a Archicadu, dokumentace DDS-CAD. Vzorové projekty D.1.4 z bakalářských prací ČVUT se
nepodařilo načíst (spojení přerušeno) – grafika výkresu typu B je popsaná podle běžné praxe; **reálný
výkres elektro od uživatele by ji ověřil** (nepovinné, žádné údaje klienta – stačí vymyšlený nebo
začerněný).

### 2.2 Revit (Electrical)

- Kategorie **Electrical Fixtures** (zásuvky), **Lighting Devices** (vypínače), **Lighting Fixtures**,
  **Electrical Equipment** (rozvaděče). Zásuvky a vypínače jsou rodiny „face-based“ – kurzor je nabídne
  na líci stěny, mezerník otočí. Výška = Elevation (offset od podlaží).
- **Switch System:** svítidla se přiřadí k vypínači (Create Systems › Switch, pak Edit Switch System ›
  Add to System › Select Switch). Je nezávislý na okruzích. Slabina, na kterou si uživatelé stěžují:
  **jedna skupina = jeden vypínač**, schodišťové a křížové zapojení neumí.
- **Electrical Circuit:** vybrat prvky › Power / Lighting › Select Panel. Okruh dostane číslo podle
  rozvaděče; popisek prvku ukáže „RH-3“. **Wire** (oblouková / lomená čára) jde vygenerovat z okruhu
  (Arc Wire) včetně šipky „home run“ k rozvaděči; čárky na drátu značí počet vodičů.
- **Panel Schedule** (tabulka rozvaděče) a výkazy po kategoriích (počty, místnost, výška). Kontroly:
  prvek bez okruhu („Show Disconnects“).
- Poučení: vazby jsou **vztahy jako objekty** (systémy), kresba čar se z nich počítá; okruhy a ovládání
  jsou dva nezávislé systémy.

### 2.3 Archicad

- Do verze 29 elektro = knihovní objekty GDL (zásuvky, vypínače, svítidla) + popisy + výkazy (Interactive
  Element Schedule); vazby žádné, čáry kreslené ručně 2D.
- **Archicad 30 (MEP Designer, Collaborate / Max, „první experimentální krok“):** nástroje **Electrical
  Device** (zásuvka, vypínač, zátěž – svítidlo) a **Electrical Panel** (rozvaděč); zařízení se seskupují
  do pojmenovaných **okruhů** (u zásuvky vlastnost Supply circuit, druh zátěže, příkon); **Electrical
  Project Settings** (napětí, druhy zátěží, kabely); okruhy jdou v půdorysu zobrazit přes Model View
  Options; popisy prvků a rozvaděče; okruhy a zařízení do výkazu; export s IFC třídami.
- Poučení: okruh je vlastnost / skupina prvků, zobrazení okruhů je **volba zobrazení** (u nás styl
  a kombinace přepisů), výkaz je stejný mechanismus jako u stavebních prvků.

### 2.4 DDS-CAD (dnes DDScad, Graphisoft)

- Modul **Installation** (půdorys nebo model z IFC / DWG podkladu) a **Schematic**, sdílená databáze:
  změna v půdorysu se promítne do schémat a naopak. Přístroje jsou „inteligentní“ objekty s daty;
  vkládání se přichytí ke stěně, propojení se dočistí samo.
- **Seznam okruhů** (circuit list) jako hlavní panel, ze kterého se generují schémata rozvaděčů a výkazy.
- Poučení: pro projektanta elektro je **seznam okruhů rozvaděče** hlavní pohled na data; u nás tabulka
  okruhů (výkaz) a sekce Okruhy v info boxu rozvaděče.

### 2.5 Co z toho beru

| Téma | Praxe | BIM-light |
|---|---|---|
| Vkládání | face-based na líc, bod na strop (Revit, Archicad, DDS) | klik na stěnu / do místnosti, náhled na bližším líci (data kroku 1 – hostitel stěna / volný bod – to už umí) |
| Ovládání svítidel | Revit Switch System (1 vypínač), výkres čárkovaný oblouk | **vazba ovládání** jako vztah: N vypínačů × skupina svítidel, písmeno skupiny, oblouk se počítá |
| Okruhy | Revit Circuit, Archicad Circuit, DDS circuit list | **okruh** jako vztah: rozvaděč + číslo + druh + členové (prvky i sloty rámečku) |
| Zobrazení okruhů | Revit wire, Archicad MVO | styl / kombinace přepisů „Elektro – okruhy barevně“, spojnice volitelná v popiscích |
| Legenda, výpis, tabulka okruhů | výkazy, panel schedule | nové zdroje výkazu (základ 8), bez jističů a výpočtů |
| Rámeček | Revit vnořená rodina, Ardit Rámeček | **sestava** = typ ze slotů s odkazy na typy (katalog část 9) |
| Kontroly | Revit Show Disconnects | kontrola modelu: svítidlo bez vypínače, vypínač nic neovládá, prvek bez okruhu |

### 2.6 Zdroje

- ČSN 33 2130 ed. 4 (tzb-info): https://www.tzb-info.cz/normy/csn-33-2130-ed-4-2024-12
- Výšky zásuvek a vypínačů v praxi: https://www.ceskestavby.cz/clanky/zasuvky-a-vypinace-kde-nesmi-byt-a-kam-je-urcite-umistit-v-hojne-mire-32299.html
- Stavební výkresy a schémata (MU, učební text): https://is.muni.cz/el/ped/podzim2018/TI1001/um/13_Stavebni_vykresy_schemata.pdf
- Revit, Switch System: https://help.autodesk.com/cloudhelp/2014/ENU/Revit/files/GUID-B676F3D2-C298-4CF6-A11E-64B439F0D8CD.htm
- Revit, požadavek uživatelů na schodišťové vypínače: https://forums.autodesk.com/t5/revit-ideas/light-switch-systems/idi-p/6494064
- Archicad 30 MEP Designer: https://help.graphisoft.com/AC/30/INT/Topics/085_MEPDesigner/introduction.html,
  https://help.graphisoft.com/AC/30/INT/Topics/085_MEPDesigner/electrical_devices.html
- DDS-CAD, elektro: https://docs.dds-cad.net/tutorials/seven/Content/Chapter%2017.%20Electrical%20Introduction/Electrical%20Introduction.htm

## 3. Ovládání v cílovém rozhraní (revize R)

Elektro se vejde do rozložení A–G bez nových panelů: **jeden nástroj v paletě C** (skupina Modelovat),
**sekce info boxu D** generované z popisu parametrů (základ 15b), **lišta příkazů B** beze změny (přesun,
kopie, pole, zrcadlení, Del už elektro umí), **F' Knihovna › Typy** pro typy a sestavy, **hlavička okna E
› styl** pro sadu Elektro. Nic není jen na myš: každé tlačítko je příkaz z registru se stejným výsledkem
pro AI (základy 6, 15).

### 3.1 Paleta C – nástroj Elektro

- **Jeden nástroj „Elektro“** (ikona zásuvky, zkratka E – ověří hlídač zkratek) se třemi **metodami**
  v info boxu (řada ikon nahoře, jako metoda stěny): **Vložit** · **Ovládání** (vazba vypínač → svítidla) ·
  **Okruh**. Nástroj s metodami má v paletě trojúhelník v rohu; varianty se vybírají i z nabídky.
- **Rychlý výběr typu na levý klik** na nástroj (pravé tlačítko a podržení jen zkratka navíc, paměť
  „Levý klik místo pravého“): nabídka se záložkami **Přístroje / Zařízení / Svítidla / Rozvaděče /
  Sestavy**, každá položka = miniatura značky v barvě skupiny + název + výchozí výška; nahoře hledání
  („data“, „1050“), naposledy použité typy jako první řádek, dole **Nová sestava…** a **Upravit typy…**
  (F' Knihovna › Typy, filtr Elektro). Výběr typu zapne nástroj v metodě Vložit.
- **Sada a viditelnost:** nástroj je v paletě vždy. Když se prvek vloží do okna, kde je vrstva Elektro
  skrytá (Studie, Projekt), hláška u kurzoru nabídne **„Přepnout okno na sadu Elektro“** – prvek se
  nevloží neviditelně bez varování.

### 3.2 Info box D – sekce (nástroj i vybraný prvek, Instance / Typ)

Info box se generuje z jednoho popisu parametrů pro nástroj (výchozí hodnoty nových prvků) i výběr
(stejné pole pro víc prvků, „různé“). Přepínač **Instance / Typ** nahoře: Typ upravuje typ pro všechny
instance (výchozí výška, značka, popis do legendy, třída IFC).

| Sekce | Pole | Poznámka |
|---|---|---|
| **Typ** | rozbalovací seznam s miniaturou a hledáním (jako rychlý výběr) | změna typu u vybraných = `electro.update { typeId }` |
| **Osazení** | hostitel (Stěna / Strop – ikony), výška osy nad čistou podlahou (prázdné = výchozí typu, šedě „1050 z typu“), u stěny strana (dvojitá šipka i ve výkrese), u volného natočení | výška se dá napsat i do trackeru |
| **Označení** | text (S2a, Z1, RH), u prvků v okruhu / vazbě šedě „Z3 z okruhu“ se zámkem (základ 16) | odemknout = ruční text |
| **Rámeček** (jen sestava) | sloty jako řada miniatur, klik na slot = výběr komponenty, ＋ / ×, rozložení vedle sebe / pod sebou | instance může sloty přepsat |
| **Značka v půdorysu** | velikost (mm na papíře, výchozí 4), odsazení podél / od stěny, natočení, „Vrátit na místo“ | odsazení jde i úchopem |
| **Rozvaděč** (jen rozvaděč) | šířka × výška × hloubka, zapuštění, druh (hlavní / podružný / elektroměrový / datový); pod tím **Okruhy rozvaděče** – seznam s počty prvků, ＋ Nový okruh | seznam = obdoba DDS circuit list |
| **Svítidlo** (jen liniové) | délka | i úchopem konce |
| **Vazby** (vypínač / svítidlo) | „Ovládá: a – 3 svítidla, b – 2“ / „Ovládáno: S2 (a)“, tlačítka Upravit, Zrušit | Upravit = metoda Ovládání s touto vazbou |
| **Okruh** | rozvaděč, okruh (seznam „Z3 – zásuvky kuchyň“ + Nový), u sestavy po slotech | |

Sekce, které pro vybraný druh nedávají smysl, se neukazují. Občasné akce (Kontrola elektro, Legenda na
výkres) jsou položky v sekci, ne široká tlačítka (revize, nález 16).

### 3.3 Vkládání (metoda Vložit)

1. Kurzor nad stěnou: **náhled značky na bližším líci**, kolmo do místnosti, v barvě skupiny; dočasné kóty
   ke dvěma nejbližším bodům na líci (roh, ostění otvoru, jiný elektro prvek) – Tab je přepne do zápisu
   čísla (tracker „Od rohu“, „Výška“). Přichytávání (základ 20): roh, ostění, osa místnosti, střed úseku
   líce, jiný prvek elektro (zarovnání „nad sebe“).
2. **Klik vloží** prvek (`electro.create`), nástroj zůstane zapnutý (řetězové vkládání), Esc skončí.
   Mezerník přehodí stranu stěny (Revit), stejně jako dvojitá šipka u vybraného prvku.
3. Typ na strop (svítidlo, hlásič, Wi-Fi): kurzor kdekoli v místnosti, přichytí se ke **středu
   místnosti**, k osám a k jiným stropním prvkům; Shift = volný bod. Liniové svítidlo / LED pásek:
   dva kliky (začátek, konec), nebo klik a délka z info boxu.
4. Typ na stěnu kliknutý mimo stěnu se nevloží – nápověda u kurzoru „Klikni na stěnu“; nejbližší líc do
   300 mm se nabídne (pravidlo jako u otvoru).
5. Rozvaděč: náhled skříně ve skutečné velikosti na líci, zapuštění z info boxu.
6. **Označení se samo nevymýšlí** (výjimka: rozvaděč dostane RH / R1 … podle druhu), plní ho vazby
   a okruhy (3.6, 3.7); ruční text jde vždy.

### 3.4 Výběr, úchopy, kopie, Del

- Elektro prvky se **vybírají klikem a rámečkem** (zrušit `NOT_PICKED`), v sekci Metoda výběru přibude
  „Vybírat elektro“ (v sadě Elektro zapnuté, ve Studii a Projektu jsou skryté, takže nevadí). V sadě Elektro
  se naopak ve výchozím stavu **nevybírají stěny ani desky** (šedý podklad) – kliknutí na značku tak nikdy
  nechytí stěnu pod ní; volba jde přepnout.
- **Úchopy** (světle modré, pravidla interakce 25 – pohne se uchopený): bod osazení (posun po líci; tažení
  na jinou stěnu prvek přesadí – `electro.move` s novým hostitelem), značka (odsazení, vznikne odkazová
  čára), u liniového svítidla dva konce, u rozvaděče boky skříně (šířka). Dvojitá šipka = druhá strana stěny.
- **Lišta B beze změny:** Přesunout, Kopírovat, Pole (řada zásuvek po 600 mm, mřížka svítidel), Zrcadlit,
  Zarovnat, Kopírovat vlastnosti (výška, typ, označení) – jádro to už umí, kopie na stěně zůstane na líci.
  Kopie mimo stěnu u stěnového typu se přichytí na nejbližší líc, jinak se nevloží (hláška).
- **Del** = smazání (`element.delete`); smazání vypínače nebo svítidla upraví vazby (3.6), smazání
  rozvaděče se zeptá, zda smazat i jeho okruhy (bez prvků), nebo zrušit.
- Karta prvku po najetí: typ, výška, místnost (počítaná), okruh, ovládá / ovládáno.

### 3.5 Sestavy rámečku (vlastní kombinace komponent)

- **Nová sestava…** (rychlý výběr, F' Knihovna › Typy, info box sekce Rámeček › „Uložit jako sestavu“):
  okno střední velikosti (kostra okna R1): vlevo náhled rámečku v měřítku značky, vpravo **seznam slotů
  1–5** (miniatura + rozbalovací typ komponenty, šipky ↑↓ pořadí, ×), ＋ Přidat slot, rozložení vedle sebe /
  pod sebou, název (navrhne se sám „Zásuvka + datová + anténní“), výchozí výška (navrhne nejčastější
  výšku komponent), osazení vždy stěna. Dole Zrušit / **Vytvořit**.
- Komponenta je **odkaz na typ** (zásuvka, vypínač č. 1 / 5 / 6, datová, anténní, stmívač, ovladač
  stínění, termostat…). Změna typu komponenty se projeví ve všech sestavách. Komponenta nesmí být sama
  sestava, rozvaděč ani stropní typ (kontrola příkazu).
- Knihovní dvojzásuvka, trojzásuvka, přepínač + zásuvka, zásuvka + datová a nad linkou se převedou na
  sestavy se stejnými id (`et-…`), takže nic v projektu nezmizí.
- Instance může sloty přepsat přímo v info boxu (sekce Rámeček) – bez zakládání typu; „Uložit jako
  sestavu“ z ní udělá typ.
- Příkazy: `electroType.createAssembly { name, slots: [typeId…], layout, defaultHeight? }`,
  úprava `electroType.update { slots }`, instance `electro.update { slots: [typeId…] }`.

### 3.6 Vazby ovládání vypínač → svítidla (metoda Ovládání)

**Model:** vazba je **vztah jako objekt** (základy 1–3): `ElectroControl { id, storeyId, letter,
switches: [{ elementId, slot? }], lights: [elementId…] }`. Jedna vazba = jedna spínaná skupina svítidel;
může mít **víc vypínačů** (č. 6 schodišťový, č. 7 křížový) a jeden vypínač může mít **víc vazeb** (č. 5
sériový: klávesa a, klávesa b; u sestavy slot). Revit tohle neumí, výkresy to potřebují.

**Ovládání myší:**

1. Metoda Ovládání: klik na **vypínač** (u sestavy na slot vypínače) – zvýrazní se a jeho dosavadní vazby
   se ukážou. Info box: „Nová skupina (písmeno c)“ nebo výběr existující skupiny.
2. Klikání na **svítidla** je přidává / odebírá (přepínač), čárkované oblouky se kreslí hned. Rámeček
   přidá víc svítidel. Klik na **další vypínač** se Ctrl ho přidá do téže vazby (schodiště).
3. **Enter nebo klik do prázdna = hotovo** (jeden krok Zpět „Ovládání a“), Esc zruší rozdělanou úpravu.
4. Z výběru: vybrat vypínač a svítidla → info box „Propojit vybrané“ (stejný příkaz).

**Označení a písmena:** vazba dostane **další volné písmeno na podlaží** (a, b, c … z, aa); svítidla ho
převezmou do svého označení (zamčené, šedě „a z vazby“), vypínač dostane písmena svých vazeb („a, b“ u
sériového). Číslo řazení spínače (1 / 5 / 6 / 7) je **vlastnost typu** (popis do legendy), nepíše se.
Ruční označení zůstává možné (odemknout zámek). Písmeno jde v info boxu vazby přepsat; duplicitní písmeno
na podlaží hlásí kontrola.

**Kresba (počítaná, nic se neukládá jako čára – základ 4):** čárkovaný oblouk od vypínače k nejbližšímu
svítidlu skupiny a dál řetězem k dalším (pořadí = nejkratší cesta), vyboulení ~15 % délky, na stranu do
místnosti; oblouky se přepočítají při každém posunu. Barva skupiny Osvětlení a ovládání, pero a typ čáry
**jen z funkce grafiky** (nová položka kresby „Vazba ovládání“, kategorie `electrical`, žádné pevné mm).
Styl má v popiscích přepínač **Vazby: oblouky / jen písmena / nic** – Elektro 1:50 oblouky, budoucí styl
„Projekt elektro“ jen písmena (výkres typu B, 2.1). Volba „řetěz / hvězda“ v nastavení kresby elektro.

**Zánik:** smazání svítidla ho z vazby odebere; smazání posledního vypínače nebo posledního svítidla smaže
vazbu (řádek `electroControl` v tabulce průřezových pravidel, základ 7). Kopie vypínače se svítidly
v jednom výběru zkopíruje i vazbu (nové písmeno); kopie samotného svítidla vazbu nemá.

**Příkazy:** `electroControl.create { switches, lights, letter? }`, `electroControl.update { add / remove
lights, switches, letter }`, `electroControl.delete`; dotaz `electroControl.list { storeyId? }`
(vypínač → písmena → svítidla).

### 3.7 Okruhy k rozvaděči (metoda Okruh)

**Model:** `ElectroCircuit { id, boardId, number, kind, name, members: [{ elementId, slot? }] }`,
`kind` = zásuvkový / světelný / datový / anténní / zabezpečení / jiný (výchozí podle skupiny prvku).
Rozvaděč je obyčejný elektro prvek druhu `board`. Prvek nebo slot je nejvýš v jednom okruhu. Bez jističů,
kabelů a příkonů ([R] rozsah bez výpočtů) – jen volný text **Poznámka** u okruhu („B16, CYKY 3×2,5“),
který se objeví v tabulce.

**Označení:** prvek v okruhu dostane označení **předpona druhu + číslo** – Z3 (zásuvkový), L2 (světelný),
D1 (datový), T1 (anténní), E1 (zabezpečení) – sestava podle slotů „Z2, D1, T1“ (vzor Ardit z kroku 1).
Předpony jsou nastavení projektu (Nastavení › Elektro), číslování po rozvaděči; u podružného rozvaděče
volba „s předponou rozvaděče“ (R1-Z3). Svítidlo ve vazbě i okruhu ukáže obojí („L2 a“), pořadí nastavitelné.
Ruční označení se zámkem jako u vazby.

**Ovládání myší:**

1. Metoda Okruh: info box nahoře **rozvaděč** (seznam rozvaděčů podlaží i domu; když žádný není, „Vložit
   rozvaděč“ přepne do metody Vložit s typem RH) a **okruh** (seznam + Nový okruh – další volné číslo
   daného druhu).
2. Klik na prvek / slot ho přidá do okruhu (klik na člena ho odebere), rámeček přidá víc prvků; prvek
   z jiného okruhu se přesune (hláška v řádku nápovědy). Prvky okruhu svítí barvou okruhu.
3. Enter / klik do prázdna = hotovo; Esc zruší.
4. Z výběru: vybrat prvky → sekce Okruh v info boxu → vybrat okruh nebo Nový.
5. Info box rozvaděče, sekce **Okruhy rozvaděče**: seznam okruhů (číslo, název, počet prvků, místnosti),
   přejmenovat, přečíslovat (posune ostatní), smazat, „Vybrat prvky okruhu“.

**Kresba:** kombinace přepisů **„Elektro – okruhy barevně“** (koncepce G 8, už v nabídce) obarví prvky
po okruzích (paleta barev z nastavení, ne pevné hodnoty v generátoru). Spojnice okruhu (lomená čára mezi
členy a šipka k rozvaděči jako Revit „home run“) je volba stylu **Okruhy: nic / šipka k rozvaděči /
spojnice** – výchozí **nic** (česká praxe RD trasy nekreslí); počítá se, neukládá.

**Příkazy:** `electroCircuit.create { boardId, kind, number?, name?, members? }`, `electroCircuit.update
{ add, remove, number, name, note }`, `electroCircuit.delete`, `electroCircuit.renumber { boardId }`;
dotaz `electroCircuit.list { boardId? }` (s prvky a místnostmi).

### 3.8 Legenda, výpis, tabulka okruhů (výkazy, základ 8)

Tři nové **zdroje výkazu** (`schedule/source-electro*.ts`), stejný mechanismus jako výpis místností –
jdou na výkres, do CSV a AI je čte stejným dotazem:

| Výkaz | Řádky | Sloupce (výchozí, upravitelné) |
|---|---|---|
| **Legenda značek elektro** | po skupinách legendy (nadpis v barvě skupiny), typ = řádek | Značka · Popis · Výška [mm] (výšky výskytů lomítkem „300 / 1050“, stropní „strop“) · Ks |
| **Výpis elektro prvků** | prvek, seřazeno podle místnosti | Místnost · Označení · Typ · Výška · Strana / strop · Okruh · Ovládá |
| **Tabulka okruhů** | okruh, po rozvaděčích | Rozvaděč · Okruh · Druh · Název · Místnosti · Ks prvků po druzích · Poznámka |

- Filtr podlaží (legenda „– 1.NP“) a volba **„sestavy rozložit na komponenty“** (Ks zásuvek, datových…)
  u legendy (katalog část 9). Značka do buňky se kreslí stejnou funkcí jako v půdorysu.
- V Obsahu › Výkazy přibudou tři položky; v info boxu rozvaděče odkaz „Tabulka okruhů“.
- **Kontrola elektro** (do Kontroly modelu, nálezy s opravou): svítidlo bez vypínače, vypínač nic
  neovládá, prvek bez okruhu (jen když projekt má aspoň jeden okruh), duplicitní písmeno / číslo okruhu,
  zásuvka v zóně 0–1 koupelny (až budou zóny místností – zatím jen poznámka).

### 3.9 3D a řez

- Každý typ dostane jednoduché **tělo 3D** z parametrů (žádná vlastní síť): přístroj na stěně = deska
  rámečku 80 × 80 × 10 mm na slot (sestava = sloty vedle sebe / pod sebou), krabička se do 3D nekreslí;
  stropní svítidlo = válec Ø 200 × 60 (rozměr typu), závěsné s lankem, liniové = hranol délka × 60 × 40,
  hlásič Ø 100 × 40, rozvaděč = skříň (šířka × výška × hloubka, zapuštění do stěny). Barva = materiál
  „Elektro – přístroj“ (bílá) a skupina jako přepis pro sadu Elektro.
- Prvek na stěně leží na líci, výška = osa; stropní pod spodním lícem stropu místnosti (výška stropu
  z desky / podlaží).
- V řezu se kreslí jen přístroje přeťaté rovinou řezu nebo v pohledu za ní (jako nábytek); **pohled na
  stěnu** (rozvinutí, později) ukáže rámečky ve skutečné výšce – teprve tam má smysl rozložení „pod sebou“.

### 3.10 IFC (data hned, zápis s exportem IFC)

| BIM-light | IFC4 |
|---|---|
| prvek | třída a PredefinedType z typu (`IfcOutlet`, `IfcSwitchingDevice`, `IfcLightFixture`, `IfcElectricDistributionBoard`…), `IfcRelContainedInSpatialStructure` podlaží, místnost přes `IfcRelReferencedInSpatialStructure` |
| typ | `Ifc…Type` + `IfcRelDefinesByType` |
| sestava | `IfcElementAssembly` + komponenty přes `IfcRelAggregates` |
| okruh | `IfcDistributionCircuit` (PredefinedType ELECTRICAL), členové `IfcRelAssignsToGroup`, rozvaděč přes `IfcRelServicesBuildings` / port (ověří se při exportu) |
| vazba ovládání | `IfcBuildingSystem` / `IfcGroup` „Ovládání a“ s vypínači i svítidly (`IfcRelAssignsToGroup`) – obdoba Revit Switch System; přesná podoba se ověří proti prohlížečům IFC |
| výška, označení, okruh | `Pset` (Elevation, Tag, Circuit) + vlastní `Pset_BIMlight_Electro` |

Export IFC v programu zatím není (záložka Export „připravujeme“) – etapa E2f připraví jen data a test
mapování v jádře; zápis souboru přijde s exportem.

### 3.11 AI (základy 6, 15)

- Každý krok myší = jeden příkaz z registru (3.5–3.7); dotazy `electro.list`, `electroType.list` (se
  sloty), `electroControl.list`, `electroCircuit.list`, výkazy jako dotaz. Scénář
  `ai/scenario-electro*.test.ts` dostane kroky: vložit sestavu, propojit vypínač se svítidly, vytvořit
  okruh, přečíst legendu.
- Typická věta pro AI: „Do kuchyně dej nad linku tři dvojzásuvky po 600, ke dveřím vypínač, který ovládá
  obě stropní svítidla, a zásuvky kuchyně dej do okruhu Z3.“ – AI to udělá v jedné dávce (`ai_batch`,
  jeden krok Zpět). Rozmísťování „samo podle pravidel“ (zásuvky po místnostech) je mimo E2.

## 4. Datový formát (souhrn)

| Etapa | Změna | `SCHEMA_VERSION` |
|---|---|---|
| E2a | žádná (UI nad hotovými příkazy) | — |
| E2b | `ElectroType.assembly = { slots: [{ typeId }], layout }`; `ElectroElement.slots` z názvů znaků na id typů; knihovní dvoj- / trojzásuvky… jako sestavy (stejná id) | +1 |
| E2c | `model.electroControls: Record<Id, ElectroControl>`; označení prvku s původem (`markSource: 'manual' \| 'control' \| 'circuit'`) | +1 |
| E2d | `model.electroCircuits: Record<Id, ElectroCircuit>`; `project.electro = { prefixes, circuitColors }` | +1 |
| E2e | výkazy jako data v nastavení výkazů (jako výpis místností) | podle mechanismu výkazů (asi +1 u šablon) |
| E2f | `ElectroType.body?` rozměry těla 3D (výchozí z druhu) | +1 |

Vývojová fáze (pokyn 2026-12-09): bez migrací a vzorů, jen +1; najednou běží jen jedna změna formátu
v celém projektu – koordinátor řadí E2b–E2d tak, aby se nesrazily s jinou oblastí.

## 5. Etapy

Každá etapa je **funkce** (`docs/pracovni-postup.md`): akceptační list, kód za přepínačem, ukázková
scéna `?ukazka=`, odstavec nápovědy `docs/napoveda/prvky/elektro.md`, `kontrola-rozdilu` jednou.

| Etapa | Obsah | Přepínač / scéna | Odhad | Formát |
|---|---|---|---|---|
| **E2a** | nástroj Elektro (metoda Vložit), rychlý výběr typu, info box (Typ, Osazení, Označení, Značka, Rozvaděč, Svítidlo), vkládání na stěnu / strop s přichytáváním a trackerem, výběr klikem a rámečkem, úchopy, dvojitá šipka, Del, kopie / pole z lišty B, karta prvku, hláška „Přepnout na sadu Elektro“ | `?flags=elektro-vkladani`, `?ukazka=elektro-vkladani` | 1,5 dne | ne |
| **E2b** | sestavy rámečku: okno Nová sestava, `electroType.createAssembly`, sloty jako odkazy na typy, převod knihovních sestav, sekce Rámeček | `?flags=elektro-sestavy` | 1 den | +1 |
| **E2c** | vazby ovládání: metoda Ovládání, `electroControl.*`, písmena, čárkované oblouky (položka grafiky), volba stylu Vazby, průřezová pravidla | `?flags=elektro-vazby` | 1 den | +1 |
| **E2d** | okruhy: metoda Okruh, `electroCircuit.*`, označení z okruhů s předponami, sekce Okruhy rozvaděče, kombinace „okruhy barevně“, volba stylu Okruhy | `?flags=elektro-okruhy` | 1–1,5 dne | +1 |
| **E2e** | legenda značek, výpis prvků, tabulka okruhů (zdroje výkazu), Kontrola elektro | `?flags=elektro-vykazy` | 1 den | (+1) |
| **E2f** | tělo 3D, stropní výška, řez; mapování IFC v jádře (test), `Pset` | `?flags=elektro-3d` | 1 den | +1 |

**Pořadí** E2a → E2b → E2c → E2d → E2e → E2f; E2e jde i hned po E2b (legenda nepotřebuje okruhy –
tabulka okruhů se doplní po E2d). Celkem ~6,5 dne.

**Souběh s revizí rozhraní:** E2a se dotýká palety (R3) a info boxu (R5). Nástroj, metody, rychlý výběr
a sekce info boxu se ale **generují z registru a popisu parametrů**, takže když revize přestaví paletu
a info box, elektro se přestěhuje samo. Kolize je jen v souborech palety (`ui/palette*`) – E2a do nich
přidá jen záznam v registru nástrojů, ne vlastní kód. Nejvýš 5 přepínačů najednou (`flags.ts`):
E2 má mít naráz otevřené nejvýš dva.

**Rozdělení souborů:** nové části jádra po souborech (`electro/assembly.ts`, `electro/control*.ts`,
`electro/circuit*.ts`, `electro/body3d.ts`, `commands/electro/control.ts`, `circuit.ts`), každý pod 250
řádků; web `interaction/tools/electro-*.ts` po metodách.

## 6. Ukázková data

Scény jen vymyšlené: `elektro-vkladani` (byt 2+kk se stěnami, prázdný), `elektro-vazby` (obývák
se dvěma vypínači č. 6 a sériovým č. 5 nad jídelnou), `elektro-okruhy` (RD přízemí s RH, okruhy Z1–Z6,
L1–L3, D1), ukázkový dům (`?ukazka=dum`) dostane vazby a okruhy v kuchyni a obýváku.

## 7. Rozhodl Code (k potvrzení se schválením návrhu)

1. **Jeden nástroj Elektro se třemi metodami** (Vložit / Ovládání / Okruh) místo tří nástrojů v paletě –
   šetří místo v paletě (revize, nález 1) a drží elektro pohromadě.
2. **Rychlý výběr typu na levý klik**, záložky podle druhů knihovny + Sestavy, hledání a naposledy použité.
3. **V sadě Elektro se ve výchozím stavu nevybírají stěny a desky** (podklad), ve Studii / Projektu se
   nevybírá elektro (je skryté). Volba v Metodě výběru.
4. **Vazba ovládání = vztah N vypínačů × skupina svítidel s písmenem**; jeden vypínač více vazeb (č. 5).
   Písmena po podlažích a, b, c…; číslo řazení spínače je vlastnost typu, nepíše se k značce.
5. **Oblouky vazeb řetězem** od vypínače přes nejbližší svítidla, ~15 % vyboulení, do místnosti;
   alternativa hvězda v nastavení; styl volí oblouky / jen písmena / nic.
6. **Okruh = vztah rozvaděč + číslo + druh + členové (i sloty)**; označení předpona druhu + číslo (Z3, L2,
   D1, T1, E1), předpony nastavitelné; bez jističů a výpočtů, jen poznámka.
7. **Spojnice okruhů ve výchozím stylu nekreslit** (česká praxe RD), volba stylu šipka / spojnice.
8. **Označení z vazby / okruhu je generované se zámkem** (základ 16), ruční přepis zůstává.
9. **Sestava = typ s odkazy na typy komponent**, 1–5 slotů, komponenta jen stěnový nesložený typ;
   knihovní složené typy převést na sestavy se stejnými id.
10. **Tělo 3D jen deska rámečku / jednoduchý tvar**, krabičky se do 3D nekreslí.
11. **Vazba ovládání do IFC jako skupina** (obdoba Revit Switch System), okruh `IfcDistributionCircuit`;
    ověří se při exportu IFC.
12. **Kontrola „prvek bez okruhu“ jen v projektu, který okruhy používá** – výkres vývodů architekta
    (typ A) okruhy mít nemusí a hlášky by rušily.
13. **Výšky typů se nemění** – odpovídají ČSN 33 2130 ed. 4 i legendě uživatele (potvrzeno 2026-11-28).

Po schválení se body zapíšou do „Rozhodl Code“ v `docs/STAV-elektro.md` a část 9 katalogu se označí jako
schválená.

## 8. Mimo rozsah E2

Výpočty (jističe, průřezy, úbytky, bilance příkonu), jednopólové schéma rozvaděče, trasy kabelů jako
prvky, automatické rozmístění zásuvek podle pravidel, koupelnové zóny jako prvky, hromosvod a uzemnění,
EPS a EZS jako systémy s ústřednou (jen značky), pohled na stěnu (rozvinutí) – samostatné budoucí kroky.

## 9. Co by pomohlo od uživatele (nepovinné)

- Jeden **reálný výkres elektro** z praxe (začerněný nebo vymyšlený, mimo repo) – ověří grafiku vazeb
  a značení okruhů (výkres typu A i B v 2.1). Bez něj platí návrh výše.

## 10. Otázka

**Začít E2a (vkládání a výběr myší) hned ve stávající paletě a info boxu, nebo počkat, až revize
rozhraní dokončí paletu (R3) a info box (R5)?**
Doporučuji hned: nástroj a sekce se generují z registru a popisu parametrů, revize je pak přestěhuje bez
přepisování, a elektro se dá konečně zkoušet myší o ~3 dny dřív.
