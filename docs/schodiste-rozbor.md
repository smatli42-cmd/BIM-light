# Schodiště a zábradlí – rozbor (ČSN, Revit, Archicad, Ardit × BIM-light)

Úkol uživatele 2026-12-01: „Jedna opravdu velká věc, kterou jsme ještě nezačali, jsou schodiště a zábradlí.“
Tento rozbor shrnuje normy, jiné programy a českou praxi; návrh dat, kresby, etapy a otázky jsou
v `docs/katalog-schodiste-zabradli.md`. Platná rozhodnutí, ze kterých se vychází (neměněna):
`rozhodnuti-prvky-stavby.md` sekce 7 (Schodiště a zábradlí) a 15 (Otvor pro schodiště), základy 5, 12, 16,
18, 19, 20, 21, etapa „Schodiště a profil po trase“ (`postup-etapy-bim-light.md`). Hlavní projekt uživatele je
půdní vestavba – nové schodiště do podkroví (často stísněné, do L nebo se zabíhavými stupni).

**Pozor na zdroje norem:** texty ČSN nejsou volně dostupné. Hodnoty níže jsou z učebnic (ČVUT, VUT),
portálů (estav.cz, tzb-info) a starších předpisů; v katalogu se ukládají jako **data k ověření** (tabulka
normových pravidel), ne jako konstanty v kódu. Kde si zdroje odporují, je to vyznačeno **[ověřit]**.

## 1. ČSN 73 4130 Schodiště a šikmé rampy (2010)

**Pojmy** (estav.cz „Schodiště – rozumíte jeho názvosloví“):
- **Stupeň** – výška *h* (podstupnice), šířka *b* (nášlap měřený na výstupní čáře), **přesah** (nos) nad
  nižším stupněm; **rameno** = nejméně 3 stupně mezi podestami; **podesta** (podlažní, mezipodesta);
  **zrcadlo** (prostor mezi rameny), **vřeteno** (sloup točitého schodiště), **schodnice** (nosník ramene).
- **Výstupní čára** – myšlená čára po ose výstupu, spojuje přední hrany stupňů od prvního do posledního;
  na ní se měří šířka stupně *b* a sklon. U přímého ramene v ose; u zakřivených ramen posunutá do
  šířky ramene (běžně v polovině, u širokých nejvýš ~550 mm od vnitřní hrany) **[ověřit]**.
- **Sklon ramene** α: tg α = h / b.

**Výpočet** (VUT „S10 návrh schodiště“, estav.cz „Výpočet schodiště“):
1. Konstrukční výška *H* = rozdíl čistých podlah (podlaží → podlaží).
2. Počet stupňů *n* = H / h_předběžná, zaokrouhlit na celé číslo; **h = H / n se nezaokrouhluje**
   (popis „172,5“).
3. **2h + b = 630 mm** (krok), odchylka do 600–650 **[ověřit]**; *b* se dopočte, zaokrouhlí na celé mm.
4. Počet nášlapů v rameni = počet stupňů − 1 (poslední nášlap je podesta / podlaha).
5. U dvouramenného symetrického schodiště sudý počet stupňů (stejná ramena).
6. Všechny stupně ramene stejně vysoké, u přímého ramene i stejně široké.

**Mezní hodnoty** (druhotné zdroje, ukládat jako data **[ověřit]**):

| Veličina | Hodnota ze zdrojů |
| --- | --- |
| výška stupně *h* | doporučeno 150–190; hlavní schodiště bytového domu ~ do 175, RD a uvnitř bytu ~ do 180–190 |
| sklon hlavních schodišť | běžná 25–35°; bytový dům 35° s výtahem, 33° bez výtahu; strmá 35–45° (vedlejší, podkroví) |
| počet stupňů v rameni | nejvýš 16, v RD a uvnitř bytu až 18; nejméně 3 |
| šířka ramene (čistá) | RD hlavní ≥ 900 (lépe 1000); bytový dům ≥ 1100; vedlejší a do podkroví méně (~750) |
| podchodná výška (svisle nad hranou stupně) | h_p = 1500 + 750 / cos α, nejméně 2100 |
| průchodná výška (kolmo ke sklonu) | h_pr = 750 + 1500 · cos α, nejméně 1900 (u podkroví výjimky) |
| podesta | hloubka ≥ šířka ramene (lomená), mezipodesta přímého ≥ krok + nášlap **[ověřit]** |
| zakřivená ramena | zúžený konec stupně nejméně ~130 mm (měřeno 150 od vnitřní hrany) **[ověřit]** |

Příklad (estav.cz): α = 32° → h_p = 1500 + 750 / cos 32° ≈ 2384 mm, h_pr ≈ 2022 mm.
Na změny dokončených staveb (rekonstrukce, půdní vestavby) se norma použije **přiměřeně** (tzb-info,
anotace normy) – proto kontroly jen upozorňují, nebrání (rozhodnutí 7).

**Madla** (ČSN 73 4130, učebnice): madlo aspoň po jedné straně, u širších ramen po obou **[ověřit šířku]**;
výška madla 900–1000 nad přední hranou stupně, odstup od stěny ≥ 40–50, průřez uchopitelný (Ø 30–50),
madlo přesahuje první a poslední stupeň **[ověřit]**.

## 2. ČSN 74 3305 Ochranná zábradlí (2008)

- **Kdy:** volný okraj s volnou hloubkou nad ~500 mm (schodišťová ramena, podesty, galerie, otvor ve
  stropě) **[ověřit]**.
- **Výška** podle volné hloubky (starší předpis psp.cz 1996, Slovenská STN 74 3305:2014 = ČSN 2008
  s úpravami): základní **1000**, snížená **900** (malá volná hloubka; u schodišťových ramen měřeno svisle
  od přední hrany stupně), zvýšená **1100** nad 12 m. Mezní hloubky (1,5 / 3 / 12 m) se mezi zdroji liší
  **[ověřit]**.
- **Výplň:** mezery tak, aby neprošla koule Ø 120 mm (běžně citovaná zásada, ve zdrojích nepotvrzeno
  **[ověřit]**); kde se pohybují děti, výplň **nesmí být lezitelná** (žádné vodorovné příčle).
- **Mezera u spodku** mezi nášlapem a spodní hranou zábradlí také do 120 mm (stejná koule) **[ověřit]**.
- **Síly:** vodorovné zatížení madla podle užití (ČSN EN 1991-1-1, obytné ~0,5 kN/m) – BIM-light ho jen
  zapíše do vlastností (statika mimo rozsah).

## 3. ČSN 01 3420 Kreslení schodišť (učebnice, ČVUT, VUT „V1 návod“)

**Půdorys podlaží, kde schodiště začíná:**
- Stupně plnou čarou (hrany nášlapů), rameno řezané **vodorovnou rovinou řezu** (≈ 1000–1200 nad
  podlahou) se přeruší **šikmou čarou lomu** (dvojitou, šikmo přes rameno).
- Část **nad rovinou řezu** se kreslí **čárkovaně** (nebo se vynechá), stejně jako konstrukce nad řezem.
- **Výstupní čára** tenká plná, **začíná kroužkem** na prvním stupni (podstupnici), **končí šipkou** na
  výstupu (poslední podstupnice / hrana podesty); vždy ve směru **stoupání**. Nad zlomem pokračuje
  čárkovaně (praxe se liší – někdy končí u zlomu šipkou).
- **Číslování stupňů** (volitelně, hlavně 1:50) – čísla podstupnic od 1 u nástupu.
- **Popis:** počet × výška / šířka, např. **„16 × 172,5/280“** (u ramene nebo u výstupní čáry).

**Půdorys podlaží nad:** schodiště vedoucí dolů je vidět celé plnou čarou (pod rovinou řezu), výstupní
čára končí šipkou u výstupu; otvor ve stropě je dán ořezem desky (bez úhlopříček, ty má jen prostup).
U mezipodlaží (schodiště přes více podlaží) se kreslí obě části: spodní rameno plně, horní za zlomem.

**Řez:** řezaná ramena a podesty šrafou materiálu konstrukce (ŽB, dřevo), stupně v pohledu tenkou čarou,
podstupnice a nášlapy; zábradlí a madlo v pohledu. Výškové kóty podest.

**Podrobnost podle měřítka:** 1:100 obrys ramen, hrany stupňů, výstupní čára; 1:50 navíc přesahy (nosy
čárkovaně), madla, zábradlí, číslování, popis; 1:20 a detail skladba stupně, kotvení.

## 4. Revit

- **Stair by Component** (Autodesk help *Stair by Component*, *Run Component Tool*): schodiště = sestava
  dílů **Run** (rameno), **Landing** (podesta), **Support** (boční / středová schodnice) a **Railing**.
  Rameno se kreslí klikem začátek–konec; **Location Line** (vnější schodnice / rameno vlevo / střed / vpravo)
  + odsazení. **Automatic Landing** – dvě ramena k dalšímu podlaží spojí podesta sama. Tvary ramen:
  přímé, spirála (full step, center-ends), zabíhavé do L / U (winder). Každý díl lze vybrat a táhnout
  (šipky na konci ramene přidají / uberou stupně).
- **Stair by Sketch** (*Create Stairs by Sketching a Run*): ručně nakreslená **Boundary** a **Riser**
  čáry → libovolný tvar (oblouková, nepravidelná) – stejně jako rozhodnutí 7 [R] „Náčrtem“.
- **Typ schodiště:** Maximum Riser Height, Minimum Tread Depth, Minimum Run Width, **Calculation Rules**
  (2h + b v rozmezí – vlastní vzorec), Begin / End with Riser, typy ramene, podesty a podpory (Cast in
  place / Assembled / Precast). Výška z **Base Level → Top Level** + odsazení; počet stupňů = Desired Number
  of Risers, skutečná výška stupně dopočtena.
- **Railing** (*Railings*, Baluster Placement): samostatný prvek se **Path** (náčrt trasy) a **hostitelem**
  (schodiště, rampa, podlaha – „Pick New Host“). Typ: **Top Rail** (souvislé horní madlo), **Handrail 1 / 2**
  (madla s výškou a kotvením na stěnu), **Rail Structure** (vodorovné příčle), **Baluster Placement**
  (hlavní vzor sloupků s roztečí, sloupky začátek / roh / konec, „Dist. from Previous“), panely skla.
  Přechody na podestě: plynulé (Gooseneck / Extend). Při vytvoření schodiště se zábradlí přidá samo
  (na stupně, nebo na schodnici). Známý problém (podnět uživatele): navazování úseků trasy a přechodů.
- **Anotace:** **Stair Path** (výstupní čára se šipkou, Up/Down text, začátek a konec symbolem),
  **Cut Mark** (typ čáry lomu: jednoduchá, dvojitá, cikcak; úhel a odstup), Stair Tread / Riser Number,
  popis typu. Část nad řezem podle View Range (čárkovaně = „Beyond“). API: `GetStairsPath()` – cesta
  promítnutá do spodního podlaží.
- **IFC export:** IfcStair (agregát) + IfcStairFlight (rameno) + IfcSlab LANDING (podesta) + IfcMember
  (podpory), IfcRailing samostatně.

## 5. Archicad (help.graphisoft.com, „O nástroji Schodiště“, „O nástroji Zábradlí“)

- **Nástroj Schodiště** (od AC21): kreslí se **základní čarou** (lomená, s oblouky) – tvar se odvodí
  z polohy čáry: rameno vlevo / střed / vpravo; přímé, do L, do U, zakřivené, se zabíhavými stupni
  (**vyrovnání stupňů**: několik metod), podesty v lomech nebo zabíhavé stupně (volba na každém lomu).
  Lze kreslit i **obrysem** (hranice + stupně) a **převést na náčrt** úpravou uzlů.
- **Pravidla a normy:** sada omezení (h min / max, b min / max, 2h + b rozmezí, sklon, šířka, počet stupňů,
  podchodná výška) – předvolby podle země; **Řešitel** (Solver) při porušení nabídne varianty, které
  pravidla splní (např. jiný počet stupňů, delší rameno).
- **Výška:** spodní podlaží + odsazení, horní = podlaží nad / výška; počet stupňů pevný nebo dopočtený.
- **Struktura** (zvlášť pro ramena a podesty): monolitická, nosníková (středová), konzolová (do stěny),
  **schodnicová** (boční schodnice); **stupně** (nášlap tloušťka, přesah) a **podstupnice** (ano / ne,
  sklon) zvlášť – shodné s rozhodnutím 7 [R] „geometrie + vyměnitelná konstrukce“.
- **2D zobrazení:** **značka řezu** (Break Mark – tvar a poloha podle roviny řezu), viditelná část pod
  značkou, neviditelná nad ní (vlastní typ čáry), **výstupní čára** (symbol začátku a konce, poloha na ose
  nebo vlastní), **číslování** stupňů, **popis**; „Zobrazit na podlažích“ (domovské + o jedno výš).
  2D symbol je samostatný od 3D (komunita hlásí nesoulad u vlastních tvarů – u nás se kreslí z modelu).
- **Nástroj Zábradlí:** hierarchie **segmenty → uzly**; části **sloupky, horní madlo, madla, výplň**
  (panely, pruty, příčle; Editor vzoru – opakování vzoru v segmentu), **asociativní** ke schodišti,
  desce, stěně, střeše, síti (sleduje hranu při změně). Při vytvoření schodiště lze přidat zábradlí
  vlevo / vpravo / obě. Přechody mezi segmenty (rameno → podesta) nastavitelné na uzlu.

## 6. Ardit Designer

Veřejně o Arditu nic dohledatelného není (vyhledávání vrací jen Archicad). Rozhraní se proto navrhne až
podle **screenshotů od uživatele** (pracovní postup – u nové funkce si vyžádat). Co na nich chceme vidět,
je v katalogu (část 9).

## 7. Česká praxe

**Konstrukce:**
- **ŽB monolitické deskové** – šikmá deska ramene + přibetonované stupně, podesta deskou; v půdorysu
  hrany stupňů, v řezu šrafa ŽB; tloušťka desky ~ 1/25–1/30 rozpětí (120–180).
- **ŽB lomené (zalomená deska)** – deska sleduje stupně („zubová“), lomí se na podestu.
- **Prefabrikované** ramena a podesty (panelové domy).
- **Dřevěné:** **schodnicové** (dvě boční schodnice, stupně zapuštěné / sedlové na zubové schodnici),
  **zavěšené** (stupně kotvené do stěny + táhla), **středová schodnice**, **půdní skládací** (výrobek –
  rozměr otvoru ~ 1200 × 600–700, výška do ~ 3000, sklon ~ 60–65°, výrobce Fakro, Oman).
- **Ocelové:** zubová schodnice z výpalku (podnět uživatele v rozhodnutí 7), středová z jeklu, vřetenové.

**Tvary** (IFC IfcStairTypeEnum má odpovídající hodnoty):
rovné jednoramenné; jednoramenné s mezipodestou; **dvouramenné lomené s podestou** (U, 180°, nejčastější
v domech); **do L** s podestou nebo se **zabíhavými (kosoúhlými) stupni**; trojramenné; **točité**
(zakřivená výstupní čára, oblouk, se zrcadlem); **vřetenové** (kolem sloupu, stísněné); kombinace.

**Stávající schodiště podle zaměření:** nepravidelné výšky stupňů (zaměřené jednotlivě), nerovnoměrné
šířky, šikmé podesty – proto rozhodnutí 7 [R] „Náčrtem“ s výškou u každého stupně zvlášť. U půdní
vestavby se nové schodiště obvykle nasazuje na stávající (2.NP → podkroví) a vede stísněně pod šikminou
→ kontrola **průchodné výšky pod střechou**, nejen pod stropem.

## 8. Shrnutí pro BIM-light

| Vlastnost | Revit | Archicad | BIM-light (návrh v katalogu) |
| --- | --- | --- | --- |
| Vytvoření | díly (rameno, podesta) | základní čára / obrys | **výstupní čára** + náčrt (rozhodnutí 7) |
| Úprava dílů | výběr dílu, šipky | uzly čáry, převod na náčrt | úchopy na odvozených dílech → mění výstupní čáru |
| Pravidla | typ (max h, min b, vzorec) | sada pravidel + řešitel | tabulka norem (data) + dotaz s variantami |
| Konstrukce | typy ramene / podpor | struktura zvlášť ramena / podesty | typ: stupně + nosná konstrukce (rozhodnutí 7) |
| 2D | Stair Path, Cut Mark | značka řezu, výstupní čára, čísla | z modelu podle ČSN, 3 podrobnosti |
| Zábradlí | Path + host + vzor sloupků | segmenty, uzly, asociace | trasa + profil po trase + mřížka výplně (rozh. 7, zákl. 18) |
| Otvor ve stropě | ručně (Shaft Opening) | ručně (otvor v desce) | **automaticky ze schodiště** (rozhodnutí 15 [R]) |

## Zdroje

- tzb-info: ČSN 73 4130 (anotace) – https://www.tzb-info.cz/normy/csn-73-4130-2010-03 ;
  ČSN 01 3420 – https://www.tzb-info.cz/normy/csn-01-3420-2004-07
- estav.cz: Schodiště a jeho základní rozměry – https://www.estav.cz/cz/2581.schodiste-a-jeho-zakladni-rozmery ;
  Výpočet schodiště – https://www.estav.cz/cz/1966.vypocet-schodiste ;
  Názvosloví – https://www.estav.cz/cz/2480.schodiste-rozumite-jeho-nazvoslovi
- VUT FAST: Návrh schodiště – https://www.fce.vutbr.cz/PST/bstud/BH02_2015/S10_navrh_schodiste.pdf ;
  čáry, písmo, šrafy – https://www.fce.vutbr.cz/pst/hlavsa.p/AH01_vykresyCaryPismoSrafy.pdf
- ČVUT FSv: Schodiště (BZA2) – https://people.fsv.cvut.cz/~hanzlhan/133bk1/BZA2_2023/prednasky_pro_WEB/BZA2_SCHODISTE.pdf ;
  cvičení BK01 – https://people.fsv.cvut.cz/~holanjak/vyuka/BK01/prezentace/cv08.pdf
- Návrh vyhlášky 1993 (vzorce, starší) – https://www.psp.cz/eknih/1993ps/tisky/t201900e.htm ;
  výšky zábradlí 1996 – https://psp.cz/eknih/1996ps/tisky/t026100m.htm
- STN 74 3305:2014 (slovenská verze ČSN 2008) – https://normy.normoff.gov.sk/norma/69404/?lang=en
- Revit: Stair by Component – https://help.autodesk.com/cloudhelp/2014/ENU/Revit/files/GUID-B1B305DF-8DBE-44A7-A7C6-16B70A3B580E.htm ;
  Run Component Tool – https://help.autodesk.com/cloudhelp/2026/ENU/Revit-ArchDesign/files/GUID-26053199-6B08-44B9-907C-F5D9AA7CEC81.htm ;
  Stair by Sketch – https://help.autodesk.com/cloudhelp/2017/ENU/Revit-Model/files/GUID-CF4B3395-C530-4AD2-961B-6ADB124BF569.htm ;
  Stair Component Type – https://help.autodesk.com/cloudhelp/2014/ENU/Revit/files/GUID-E36AE889-D507-4288-90BE-FCE2F120C2B6.htm
- Archicad: O nástroji Schodiště – https://help.graphisoft.com/AC/27/INT/_AC27_Help/040_ElementsVB/040_ElementsVB-177.htm ;
  Vytváření schodiště – https://help.graphisoft.com/AC/30/CZE/Topics/040_ElementsVB/040_ElementsVB-179.html ;
  Zobrazení půdorysu schodiště – https://help.graphisoft.com/AC/24/CZE/_AC24_Help/040_ElementsVB/040_ElementsVB-209.htm ;
  O nástroji Zábradlí – https://help.graphisoft.com/AC/29/CZE/_AC29_Help/040_ElementsVB/040_ElementsVB-205.htm ;
  asociativní zábradlí – https://help.graphisoft.com/AC/30/CZE/Topics/040_ElementsVB/040_ElementsVB-207.html ;
  Editor vzoru – https://help.graphisoft.com/AC/30/CZE/Topics/040_ElementsVB/040_ElementsVB-214.html
- IFC 4.3: IfcStair, IfcStairFlight, IfcStairTypeEnum, IfcRailing, Pset_StairCommon, Pset_RailingCommon
  (buildingSMART, standards.buildingsmart.org).
