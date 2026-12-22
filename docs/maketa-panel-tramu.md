# BIM-light – Maketa: panel vlastností trámů a prvků krovu

**Stav: schválena varianta A – Náhled nahoře (2026-12-22); body 2–6 v oddílu 8 čekají na potvrzení.** Maketa:
[artifact](https://claude.ai/artifact/P3LqybEpuRLKs3tHpUAjLr) – plátno s 25 obrázky: čtyři srovnávací listy
(dnes × A × B × C), okna programu pro každou variantu (A 8, B 4, C 4), dva listy dvanácti obrázků prvků, dva
listy schémat k polím a list pravidel. Jen průzkum a makety, žádný kód programu. Kód se dělá přesně podle
varianty A (obrázky A1–A8 a srovnávací listy); B a C zůstávají v dokumentu jen pro srovnání.

Zadání uživatele (2026-12-22): „upravit jejich panel vlastností a to obrázky jednotlivých komponent jako
pozednice, krokev atd., aby to vypadalo hezky, a klidně upravit celý panel vlastností, aby byl přehlednější …
chci to přehledně a názorně, bude vidět, co se mění, hezky to má zpracovaný Archicad.“ Z toho pevně platí:

- dvanáct obrázků prvků v jednom stylu, čitelných velkých i jako dlaždice, ve světlém i tmavém motivu,
- při najetí na pole nebo při jeho změně je na obrázku vidět, čeho se pole týká,
- pořadí a seskupení podle toho, co se mění nejčastěji; nic z dnešních funkcí nezmizí.

Editor typů (okna, dveře) je další úkol; tady je jen zvolen obrazový jazyk, který tam půjde použít také. Okno
Nastavení krovu se nemění. Díly rozhraní jsou z `prirucka-vzhledu.md`, barvy a míry z
`apps/web/src/styles/theme.css`, výchozí průřezy z `packages/core/src/beam/library.ts`; ukázková data jsou
vymyšlená.

## 1. Dnešní panel: co umí a kde to je v návrhu

Podle `ui/infobox/Beam*.tsx`, `ui/beam-schema/`, `ui/roof-frame/TrussMove.tsx` a nápovědy `prvky/krov.md`. Dnešní
panel má pole „popisek nad polem“ a v okně 1366 × 768 (na panel zbývá 584 px) je vysoký: krokev z generátoru
2 061 px, pásek 2 612 px, kleština 2 375 px, více trámů 2 251 px, nový trám 1 229 px.

| Co je dnes | Jak dnes | V návrzích |
|---|---|---|
| Hlava | „Trám · vybráno: N“ | název prvku (Krokev), pod ním typ a pozice, vlevo obrázek prvku; u více „8 trámů“ a rozpad podle prvků |
| Výběr → Seskupit (Ctrl+G) | první sekce | u více trámů tlačítko v pruhu pod hlavou; u jednoho v poslední sekci Výběr a zobrazení |
| Prvek krovu (role) | seznam | **Prvek**: seznam s obrázky (nabídka 12 prvků, okno C3) |
| Typ (průřez) | seznam „T5 · 100/200 C24“ | **Typ** v první sekci; najetí ukáže průřez ve skutečném poměru |
| Pozice (Kusovník krovu) | řádek | v hlavě („poz. 12“) a řádek v první sekci (A, B) |
| Upravit v editoru typů… | tlačítko | odkaz pod typem |
| Stav | seznam | první sekce |
| Natočení, Zarovnání svisle a vodorovně | pole a dva seznamy | sekce **Zarovnání a natočení**: osa jedním klikem na jeden z 9 bodů průřezu (A, B), dva seznamy (C); natočení pole |
| Generátor krovu: vygenerováno / ručně upraveno (zamčeno) | řádek v sekci Trám | **pruh pod hlavou**: šedý „Z generátoru krovu“, modrý se zámkem „Upraveno ručně (zamčeno)“ |
| Vrátit generátoru, Nastavení krovu… | tlačítka v sekci Trám | v témže pruhu |
| Plná vazba: poloha od začátku hřebene, posun svisle | pole v sekci Trám | sekce **Plná vazba** (sbalená, se souhrnem) |
| Pásek: výška napojení, úhel, strana, náhled, výsledek nebo upozornění | sekce jen u pásků | sekce **Pásek** hned druhá; výsledek a červené upozornění na stejném místě (upozornění v maketě není) |
| Párová kleština: výška osy | pole | sekce Kleštiny hned druhá, stejný vzor jako Pásek (obrázek na listu schémat) |
| Osa: X, Y a výška začátku a konce, délka, sklon, výšky abs. | sekce Osa, 6 polí pod sebou | sekce **Délka a výšky**: nejdřív dvě výšky, pak délka a sklon, pak X a Y ve dvou sloupcích A / B |
| Zakončení začátku a konce (8 druhů), úhel, „K prvku“ | dva seznamy + pole | sekce **Zakončení**: u každého konce dlaždice s obrázkem řezu; nabídka osmi zakončení s obrázky (okno A5); úhel a „K prvku“ pod ní |
| Zakončit podle střechy, Délka řeziva | tlačítko, řádek | sekce Zakončení |
| Upozornění „leží X m nad podlažím“ + Nastavit výšku podlaží | odstavec nad sekcemi | žlutý pruh pod hlavou (okno A8) |
| Kopírovat v rozteči: směr, rozteč, počet | sekce | sekce **Kopie v rozteči**, sbalená |
| Smazat (Del) | tlačítko | patička panelu |
| Zobrazení v okně: Skrýt, Izolovat, Skrýt v pohledu | tři tlačítka dole | sekce **Výběr a zobrazení** |
| Více trámů: „— různé —“, bez sekcí Osa a Zakončení | stejné sekce | stejné; místo obrázku dlaždice prvků s počty |
| Nový trám: schéma krovu (klik přepne prvek) a obrázek prvku | dva drátové obrázky | dlaždice 12 prvků a obrázek s čísly kliků (schéma krovu nahrazují dlaždice) |
| Nový trám: Typ „podle role“, Typy trámů… | seznam, tlačítko | Typ (průřez) „podle prvku · 80/160 C24“, odkaz Typy trámů… |
| Metoda umístění (9 voleb, nedostupné šedě s důvodem) | seznam | A dlaždice 3 × 3, B seznam s vysvětlením, C rozbalovací seznam |
| Parametry metod: poloha na zdi, vršek sloupku, pásek, délka a poloha vůči řezu, vaznice pod krokvemi | pole pod metodou | pod metodou; volby se třemi a dvěma možnostmi jsou dlaždice s obrázkem (list schémat) |
| Výška začátku a konce, natočení, kreslená čára (mezerník), zarovnání vodorovně, stav | sekce | sekce **Výška a poloha** a **Stav nových prvků** |
| Karta při najetí na prvek v kresbě | plovoucí | beze změny (v maketě není) |

Přejmenování: „Prvek krovu (role)“ → **Prvek**, „Osa“ → **Délka a výšky**, „Kopírovat v rozteči“ → **Kopie
v rozteči**, „podle role“ → **podle prvku**. Slovo role uživatel nepoužívá.

## 2. Průzkum: jak to mají jinde

Z veřejných nápověd. Co není doložené, je napsané.

| Program | Co dělá | Zdroj |
|---|---|---|
| Archicad – Nastavení trámu | strom pěti stránek, na každé živý náhled | [help AC29](https://help.graphisoft.com/AC/29/INT/_AC29_Help/040_ElementsVB/040_ElementsVB-49.htm) |
| Archicad – referenční osa | jeden z 9 bodů průřezu + odsazení a natočení; osa stojí, trám se posouvá | [help AC27](https://help.graphisoft.com/AC/27/INT/_AC27_Help/040_ElementsVB/040_ElementsVB-51.htm) |
| Archicad – zakončení | vodorovně / svisle / vlastní úhel pro každý konec zvlášť | [help AC26](https://help.graphisoft.com/AC/26/INT/_AC26_Help/040_ElementsVB/040_ElementsVB-50.htm) |
| Archicad – Info Box | metody geometrie jako řada ikon | [help AC30](https://help.graphisoft.com/AC/30/INT/Topics/040_ElementsVB/040_ElementsVB-38.html) |
| Archicad – okna a dveře | grafický panel: obrázek dílu s poli přímo na něm | [help AC28](https://help.graphisoft.com/AC/28/INT/_AC28_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-1.htm), [GDL](https://gdl.graphisoft.com/gdl-basics/graphical-ui/) |
| Archicad – RoofMaker | krokev, nárožní a úžlabní krokev, výměna, vaznice, hambalek jako samostatné objekty; krokev má živý náhled a volbu řezu u hřebene a okapu | [prvky](https://help.graphisoft.com/AC/27/INT/_AC27_Help/040_ElementsVB/040_ElementsVB-89.htm), [krokev](https://help.graphisoft.com/AC/27/INT/_AC27_Help/140_UserInterfaceDialogBoxes/140_UserInterfaceDialogBoxes-50.htm) |
| Revit – nosník | vlastnosti jako textové řádky; obrázek jen u orientace | nápověda Revit 2023, vlastnosti instance nosníku (přesná adresa stránky nedoložena) |
| Revit – konce a odsazení | modré šipky na koncích trámu v kresbě, odsazení y / z na plátně | [konce](https://help.autodesk.com/cloudhelp/2018/ENU/Revit-Model/files/GUID-E43FAF9E-6E0C-4C09-8B4C-47D0CC18FD45.htm), [y / z](https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-C3FD2AAC-4FDC-4C57-A39E-7C0F5061A4AD.htm) |
| Dietrich's – krokve | popsaná pole, předvolby, volba pro každé napojení (okap, hřeben) | [krokve](https://docs.dietrichs.com/konstruktionsprogramm/modellbereiche/dach/dachbauteile/dachbauteile-sparreneingabe) |
| cadwork | profil v půdorysu a dialog | [Roof](https://en.cadwork.com/cwen/Modules/Roof) |
| Inventor – Díra | náhled s kótami a poli na něm | [help 2014](https://help.autodesk.com/cloudhelp/2014/ENU/Inventor/files/GUID-13509CAE-15E8-4F3E-B267-B32E5BFB45F4.htm) |

Vzato jako princip (ne grafika): **náhled patří k polím** (Archicad), **osa jako jeden z 9 bodů průřezu**
(Archicad), **zakončení zvlášť pro každý konec s obrázkem** (Archicad, Dietrich's), **volby jako ikony** (Info
Box). Revit je vzor toho, čemu se vyhnout: dlouhý seznam textových řádků bez obrázku.

**Nedoloženo:** podoba ikon Archicadu a rozložení jeho mřížky 3 × 3, přesné pořadí polí Info Boxu; SEMA a hsbcad
(veřejně jen produktové stránky) a české programy; náhledy typů v Revitu. U žádného programu není doloženo, že
by při najetí na pole zvýraznil jeho kótu v náhledu – oranžové zvýraznění je vlastní krok tohoto návrhu.

### Tesařská praxe, podle které jsou obrázky nakreslené

Zdroje: cvičení ČVUT FA [C](https://www.fa.cvut.cz/studium/predmety/pozemni-stavitelstvi-ii/cviceni/2122_ps2_5ul_krovy.pdf),
VUT FAST [V](https://www.fce.vutbr.cz/pst/novotny.m/08.zastreseni_budov.pdf), ČVUT FSv
[P](https://kps.fsv.cvut.cz/upload/files/ps01-20-krovy.pdf).

| Prvek | Co musí být na obrázku správně | V maketě |
|---|---|---|
| Krokev | osedlání na pozednici i vaznici (vodorovný a svislý řez, nejvýš 1/3 výšky); sedlo je v krokvi, ne v pozednici | zářezy jsou v profilu krokve, hloubka nejvýš 50 mm |
| Pozednice | naplocho po celé délce zdi, ne na vnějším líci (nejméně 50 mm od vnitřního) | 140/140, 240 mm od vnějšího líce zdi 440 mm |
| Vaznice | na výšku, na sloupcích s pásky; krokve přes ni | 160/200 |
| Sloupek | pod vaznicí, dole na stropě nebo vazném trámu | 140/140 |
| Kleština | vždy dvojice po bocích sloupku a krokví, v úrovni vaznic, v plné vazbě | 2 × 60/160 těsně pod vaznicemi |
| Pásek | mezi sloupkem a vaznicí v podélné rovině, kolem 45° | 120/120, výška napojení a úhel jako v panelu |
| Nárožní a úžlabní krokev | v půdorysu 45°, sklon menší (tg β = tg α / √2), větší průřez; námětky u nároží od pozednice k nároží, u úžlabí od úžlabí k hřebeni | 100/200, roviny střechy průsvitně |
| Výměna | příčný trámek mezi sousedními krokvemi, nese přerušenou krokev u komína | dvě výměny nad a pod komínem |
| Hambalek | jeden vodorovný trám mezi párem krokví v horní třetině | 120/160 |
| Vzpěra | šikmo z vazného trámu do sloupku, ztužuje příčně | 140/140 pod 55° |

Nedoloženo (zvoleno podle obvyklých obrázků): hloubka zapuštění kleštin, úhel vzpěry, vzdálenost pozednice od
vnějšího líce. **Rozpor s generátorem:** obrázky vzpěry a hambalku jsou podle učebnic; generátor krovu dnes
dělá vzpěru „od paty sloupku šikmo ven pod dolní kleštiny“ a hambalek „mezi hlavami sloupků“ (viz bod 8).

## 3. Obrazový jazyk

Tři barvy, víc nic: **modrá** (`--accent`) je prvek, o kterém je řeč; **šedá** je okolí (ostatní trámy, zdivo
se šrafou jen na řezu); **oranžová** (nová proměnná `--hot`) je jen ta míra nebo hrana, které se týká pole pod
myší nebo s kurzorem. Dva druhy obrázků:

- **prvek v krovu** – axonometrie výseku krovu z hranolů; ukazuje, co to je a kde to leží. Dvanáct scén, čtyři
  pohledy (krokve shora zvenku, plná vazba příčně, vaznice podélně zevnitř, roh střechy shora);
- **schémata k polím** – ploché kolmé pohledy ve stejném peru: průřez ve skutečném poměru b × h s devíti body
  osy, boční pohled ve skutečném sklonu s výškami konců (délka zkrácená dvěma čárkami), podélný pohled na pásek,
  příčný řez s kleštinami, plná vazba na hřebeni, kopie v rozteči a dlaždice voleb (8 zakončení, poloha
  pozednice na zdi, vršek sloupku, poloha vůči řezu).

Vše je kreslené kódem bez fotek a cizích sad. Stejný jazyk jde použít v okně Nastavení krovu (dlaždice prvků
místo drátových obrázků) a v editoru typů oken a dveří: modře díl, o kterém je řeč (křídlo, rám, parapet), šedě
zbytek okna, oranžově měněná míra.

## 4. Tři návrhy

| | A – Náhled nahoře | B – Obrázky v sekcích | C – Úzký seznam + karta |
|---|---|---|---|
| Obrázek | jeden, připnutý pod hlavou; sám přepíná pohled podle pole (V krovu, Průřez, Bok, Pásek) | v každé sekci vlastní; pole stojí kolem něj | v panelu žádný; karta 300 px vyjede vedle panelu při najetí nebo psaní |
| Pole | sekce se souhrnem, řádek „popisek – pole“, otevřená jen první | sekce se souhrnem, výšky pod konci A a B, zakončení dlaždicí u konce | hustý seznam ve skupinách, vzácné věci sbalené na řádek |
| Výška panelu (krokev) | 872 px, z toho náhled 192 | 1 399 px | 695 px |
| V okně 1366 × 768 | sekce rolují v 297 px pod náhledem | roluje se 1 284 px v 489 px | roluje se 598 px v 489 px |
| Nový trám | 12 dlaždic, metody 3 × 3, náhled s čísly kliků | větší dlaždice, obrázek, metody seznamem | dva seznamy s obrázky |
| Výhody | obrázek je vždy vidět a vždy u toho, co měním; klidný panel; nejmíň práce navíc pro další prvky | nejnázornější, nejblíž Archicadu; pole u místa, kterého se týká | nejkratší, skoro vše bez rolování; nejblíž dnešku |
| Slabiny | náhled bere třetinu výšky na malém monitoru | dlouhý panel; obrázek odjede s rolováním; v 281 px těsno | obrázek není vidět, dokud nenajedu; karta zakryje kus kresby |

**Doporučení: A.** Splňuje „bude vidět, co se mění“ u každého pole bez rolování a zkracuje panel z 2 061 na 872 px.
Z B do něj jde převzít výběr osy na devíti bodech průřezu a dlaždice zakončení (už v maketě A jsou). Na výšce
768 px je náhled daň; když bude vadit, jde mu přidat sbalení na proužek se záložkami.

## 5. Pravidla chování (k potvrzení)

Platí pro všechny tři varianty, není-li řečeno jinak.

1. **Najetí myší na řádek** ukáže na obrázku pohled, ve kterém je pole vidět, a jeho míru nebo hranu oranžově;
   řádek dostane oranžovou značku vlevo. Po odjetí se vrátí pohled zvolený záložkou.
2. **Kurzor v poli** dělá totéž a drží, dokud pole neopustím. Obrázek se překresluje při každé změně hodnoty –
   má skutečný poměr průřezu a skutečný sklon vybraného trámu.
3. **Které pole ukáže který pohled:** Prvek → V krovu; Typ → Průřez (kóty b, h); výšky a X, Y konců, délka,
   sklon a zakončení → Bok (kóta výšky, bod konce, hrana řezu); osa a natočení → Průřez; pole pásku → Pásek;
   kleština → Kleštiny; plná vazba → hřeben s vazbami; kopie → půdorys kopií. Tabulka je na listu pravidel.
4. **Záložky pod náhledem** (A) volí pohled, který je vidět, když není najeto na pole; volba se pamatuje.
5. **Osa v průřezu** (A, B): klik na jeden z devíti bodů nastaví zarovnání svisle i vodorovně jedním příkazem;
   plocha kliku je třetina obrázku, ne jen tečka. Osa stojí, posune se trám (jako dnes).
6. **Zakončení:** klik na dlaždici konce otevře nabídku osmi zakončení s obrázky (levý klik). „Pod úhlem“ přidá
   pole Úhel, „oříznout k prvku“ pole K prvku; „pokos do rohu“ se jen zobrazí (dělá ho nástroj Spojit prvky).
7. **Sekce:** pořadí Prvek a průřez → Pásek nebo Kleštiny (jen u nich) → Zakončení → Délka a výšky → Zarovnání
   a natočení → Plná vazba (jen u vazby z generátoru) → Kopie v rozteči → Výběr a zobrazení; nejvýš osm. Sbalená
   sekce ukazuje souhrn hodnot. Otevřená je první, u pásku a kleštiny i druhá; stav sbalení se pamatuje.
8. **Pruhy pod hlavou:** „Z generátoru krovu“ s odkazem Nastavení krovu…; po ruční úpravě modrý pruh se zámkem
   a tlačítky Vrátit generátoru a Nastavení krovu…; žlutý pruh, když trám leží mimo své podlaží.
9. **Více trámů:** hlava „N trámů“, pod ní dlaždice prvků s počty. Různé hodnoty jsou „— různé —“. Sekce
   Zakončení a Délka a výšky nejsou; sekce Pásek je, když jsou vybrané jen pásky (jako dnes). Klik na dlaždici
   zúží výběr na ten prvek – **nová drobná funkce, volitelná**.
10. **Nový trám:** klik na dlaždici zvolí prvek, metoda „Podle prvku“ se přepne s ním a náhled ukáže čísly, kam
    se kliká. Nedostupná metoda je šedá čárkovaná a důvod říká bublina i stavový řádek. Mezerník dál přepíná
    kreslenou čáru.
11. **Klávesnice:** Tab jde poli shora dolů a obrázek sleduje fokus; šipky ↑ ↓ v číselném poli krok 10 mm (Shift
    100, Alt 1), u úhlu 1° (5°, 0,1°); Enter potvrdí, Esc vrátí. Každé potvrzení je jeden krok Zpět.
12. **Stavový řádek** (A, B) říká při najetí jednou větou, co pole dělá; u C je věta na kartě.

## 6. Obrázky na plátně

| Obrázek | Co ukazuje |
|---|---|
| Srovnání 1–4 | vybraná krokev (dnes, A, B, C, celé panely bez rolování); najetí na pole ve světlém a tmavém motivu; nový trám; zamčený pásek a osm vybraných trámů |
| A1–A8 | okno 1366 × 768: krokev z generátoru (najetí funguje naživo), najetí na výšku konce, zamčený pásek tmavě, nový trám, velikost Velké s nabídkou zakončení; 1920 × 1080: osm trámů, nový pásek tmavě, osa v průřezu se žlutým pruhem |
| B1–B4 | krokev, pásek tmavě, nový trám (pozednice na zeď) v 1920, velikost Velké s najetím na zakončení |
| C1–C4 | krokev s kartou, pásek s kartou tmavě, nový trám s nabídkou prvků v 1920, osm trámů při velikosti Velké tmavě |
| Listy prvků | 12 obrázků 372 × 225 a tři velikosti dlaždic (78 × 52, 50 × 40, 34 × 25), světlý a tmavý motiv |
| Listy schémat | průřezy, boční pohledy, pásek, kleštiny, vazba, kopie, dlaždice voleb; vždy s jednou oranžovou mírou; oba motivy |
| List pravidel | tři barvy, pole × pohled, myš a klávesnice, nabídka zakončení, pruhy pod hlavou, A v panelu 240 px |

## 7. Míry a barvy pro programátora

- **Šířka:** panel 281 px (23,3 rem, nejvýš 25 % okna), obsah 251 px; obrázky 249 px. V užším panelu se obrázek
  zmenšuje se šířkou (`max-width: 100 %`), v maketě ověřeno na 240 px.
- **Hlava:** obrázek prvku 50 × 40 px v rámečku 52 × 42, název `--fs-xl` v `--heading`, druhý řádek `--fs-xs`.
- **Pruh pod hlavou:** výška 32 px, pozadí `--surface-2` (zamčený `--accent-soft`), text `--fs-xs`.
- **Náhled (A):** obrázek 249 × 150 px na `--paper`, pod ním záložky (segment, `--fs-xs`, výška 23 px); celkem
  192 px. Karta (C): šířka 300 px, obrázek 150 px, pod ním jedna věta, stín `--shadow`, poloměr `--r-lg`.
- **Řádek pole:** popisek 104 px, pole do konce, výška 31 px (C: 96 px a 27 px). Značka najetí: svislý proužek
  3 px v `--hot` 9 px vlevo od řádku, popisek v `--hot`; pole s kurzorem má běžný prstenec `--accent-ring`.
- **Dlaždice prvku:** 3 sloupce, mezera 5 px, obrázek 76 × 46 px, název `--fs-xs`; vybraná má rámeček `--accent`
  a prstenec. Dlaždice metody: ikona 20 px a název, nedostupná čárkovaně s průhledností 0,42.
- **Dlaždice zakončení:** obrázek 44 × 34 px; v nabídce dva sloupce po čtyřech, šířka 348 px.
- **Výběr osy:** obrázek průřezu 84 × 84 px (B 112 × 118), devět bodů, vybraný plný modrý 3,6 px.
- **Barvy obrázků** (nové proměnné, světlý / tmavý): `--hot` `#c2410c` / `#fb923c`, `--hot-soft` `#ffedd5` /
  `#4a2a10`, `--pic-line` `#8b94a4` / `#687386`, `--pic-wall` `#e4e7ec` / `#2b313b`; tóny okolí `#fbfbfc`,
  `#eceff3`, `#dde2e9` / `#2c333f`, `#232933`, `#1b2029`. Prvek: `--accent` smíchaná s `--paper` na 20, 40
  a 58 % podle natočení plochy. Čáry: okolí 0,9 px, prvek 1,5 px v `--accent`, kóta 0,9 px v `--muted`, oranžová
  kóta 1,7 px tučně, zvýrazněná hrana 3 px. Tloušťky jsou v px obrazovky, ne pera výkresu – obrázky jsou
  rozhraní, ne kresba modelu.
- **Jak je kreslit:** axonometrie jsou hranoly (profil v rovině vytažený kolmo) promítnuté rovnoběžně; viditelné
  stěny se dělí na kousky a řadí podle hloubky, hrany jen na obrysu. V programu je snazší vzít tytéž scény
  a promítnout je dnešní funkcí `ui/beam-schema/iso.ts` (už hranoly řadí), jen s výplní a třemi tóny. Schémata
  jsou obyčejné SVG ze čtyř funkcí (průřez, bok, pásek, kleštiny). Geometrii berou z vybraného trámu: b, h, sklon,
  výšky, zakončení.
- **Výkon:** velký obrázek prvku má 40–50 KB SVG, dlaždice 15–25 KB; kreslit jednou a držet v paměti podle
  (prvek, průřez, sklon, motiv).

## 8. Co je potřeba potvrdit

1. **Varianta** – schválena A (2026-12-22).
2. **Oranžová** jako třetí barva rozhraní jen pro „právě měněnou míru“ (nová proměnná `--hot`); jinde se nepoužije.
3. **Výběr osy klikem na devět bodů průřezu** místo dvou seznamů (A, B).
4. **Vzpěra a hambalek:** obrázky jsou podle učebnic, generátor je staví jinak. Buď upravit obrázky podle
   generátoru, nebo později generátor; do rozhodnutí zůstávají učebnicové.
5. **Přejmenování** z bodu 1 (Prvek, Délka a výšky, Kopie v rozteči, podle prvku) a Seskupit u jednoho trámu až
   v poslední sekci.
6. **Dlaždice prvků místo klikacího schématu krovu** v panelu nového trámu.

Maketa neřeší: červené upozornění pásku a stav „Nezměněno“, panel kleštiny a metody s délkou kolmo k řezu jako
celé okno (jsou jen schémata), velikosti Malé a Největší, okno užší než 1366 px a dotyk.

## 9. Zdroj makety

Skript mimo repo (složka poznámek sessions, `tramy-maketa/`): `pic3d.mjs` (hranoly a promítání), `scenes.mjs`
(12 scén krovu), `dia.mjs` (schémata k polím), `piccss.mjs` (barvy obrázků a pravidla zvýraznění), `pui.mjs`
(panely A, B, C, dnešní podoba, okno programu, půdorys), `pcss.mjs`, `build.mjs` (25 obrázků), `notes.mjs`,
`shot.cjs` (snímky a kontrola). Kontrola u každého snímku hledá vodorovné i svislé přetečení a řádky vyšší než
44 px: na všech 25 obrázcích bez nálezu. Snímky byly prohlédnuty v obou motivech, v 1366 a 1920 a při velikosti
Velké; obrázky prvků byly porovnány s tabulkou tesařské praxe v bodě 2. Dnešní panel byl změřen na běžícím
programu (šířka 279,6 px, výšky v bodě 1). Artifact sám v prohlížeči zkontrolovaný není (chce přihlášení),
prohlédnuté jsou místní snímky téhož HTML.
