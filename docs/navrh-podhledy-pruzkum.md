# Podhledy – průzkum praxe

Stav: podklad k `docs/navrh-podhledy.md`, **schváleno 26. 12. 2026**. Sestaveno 26. 12. 2026.

Jak číst zdroje: odkaz = stránka nebo soubor, ze kterého údaj je. **(V)** = údaj jen z výtahu vyhledávače, stránku se
nepodařilo otevřít celou. **(vlastní)** = vlastní součet nebo úsudek, ne citace. Co se ověřit nepodařilo, je v oddílu 7.
Cizí výkresy v repu nejsou, jen popis a odkaz.

## 1. Předpisy: jak nízko smí podhled být

| Pravidlo | Zdroj |
| --- | --- |
| Obytná místnost má světlou výšku aspoň 2,5 m, místně smí klesnout až na 2,2 m, nejvýš nad polovinou plochy | vyhl. 146/2024 Sb. § 38 odst. 1, [zákony pro lidi](https://www.zakonyprolidi.cz/cs/2024-146) |
| V podkroví aspoň 2,2 m; u šikmého stropu musí být výška aspoň nad polovinou plochy a plocha s výškou pod 1,2 m se nepočítá | tamtéž |
| Vyhláška podhled výslovně nejmenuje. Že se měří k podhledu, je výklad pojmu světlá výška | (vlastní) |
| Zákon 215/2026 Sb. vyhlášku od 1. 1. 2027 ruší, přechodně platí nejdéle do 31. 12. 2027 | [zákony pro lidi](https://www.zakonyprolidi.cz/cs/2026-215) |

Důsledek: meze musí být nastavitelné a program jen upozorňuje, nikdy nebrání.

## 2. Systémy a konstrukce

Zkratky zdrojů: [D11](https://drepper.com/wp-content/uploads/PDFs/baustoffwissen/Gipsplatten_und_Putze_Knauf_Konstruktion_D11.pdf)
Knauf D11, německé vydání 11/2015 · [D131](http://eustavby.cz/wp-content/uploads/KNAUF-samonosn%C3%A9-podhledy.pdf) ·
[D19](https://www.anpamont.cz/files/TL%20KNAUF%20D19%20Design%20-%20podhledy.pdf) ·
[D61](https://innenausbau-steiner.at/wp-content/uploads/2020/07/dachgeschoss-systeme_d61_de_0616_1_ger_screen.pdf) ·
[RP](https://api.profikalkulator.rigips.cz/f/21/b6/21b66d8aab86102d9935f88fae5b4856-7436.pdf) Rigips podkroví ·
[RK](https://www.rigips.cz/jak-na-to/jak-na-montaz-zaveseneho-podhledu-na-krizovem-rostu/) Rigips křížový rošt ·
[RM](https://www.rigips.cz/clanky/postup-montaze-podkrovi-sikme-vodorovne-plochy/) Rigips montáž podkroví ·
[RA](https://www.gipskomplet.cz/nase-sluzby/system-rigips/_03_produkty-rigips/podhledy.pdf) přehled Rigips.

### Druhy roštu

Rošt = kovová nebo dřevěná kostra, na kterou se šroubují desky. CD profil = plechový nosník 60 × 27 mm.

| Druh | Knauf | Rigips | Kdy |
| --- | --- | --- | --- |
| Dřevěné latě | D111 | 4.05.11, 12, 14 | rovný strop, malé snížení |
| CD přímo na strop | – | 4.05.23 | nejmenší snížení |
| CD dvě roviny nad sebou | D112 | 4.05.24 | běžný zavěšený podhled |
| CD v jedné rovině, křížový | D113 | 4.05.31 | menší výška roštu |
| Bez závěsů, od stěny ke stěně | D131 | 4.13 | chodby, stropy, do kterých se nesmí kotvit |
| Tvarovaný, oblouky a schody | D19 | 4.10.50 | design |
| Podkroví | D61 | 4.70 | šikminy |

Zdroje: [D11], [D131], [D19], [D61], [RA].

### Míry, které potřebuje program

| Údaj | Hodnota | Zdroj |
| --- | --- | --- |
| Rozteč montážních profilů, deska 12,5 a 2 × 12,5 | 500 mm | [D11] |
| totéž, deska 15 / 18 a 20 / 25 | 550 / 625 / 800 mm | [D11] |
| Závěsy, křížový rošt Rigips | nejvýš 900 × 1 000 mm | [RK] |
| Výška roštu: jedna rovina / dvě roviny | 27 / 54 mm | [D11] |
| Přímý závěs / noniový / drátový | 5–180 / od 130 / od 110 mm | [D11] |
| Nejmenší snížení s deskou 12,5: jedna rovina, přímý závěs | asi 45 mm | (vlastní) součet |
| totéž: dvě roviny / noniový závěs | asi 72 / 197 mm | (vlastní) součet |
| Obvyklé snížení v bytě bez rozvodů / s bodovkami | 80–100 / 120–200 mm | (V) cestopisec.cz |
| Hmotnost 1 × 12,5 / 2 × 12,5 | asi 14 / 22–24 kg/m² | [RP], údaj z podkroví |
| Dilatace plochy | asi po 15 m, děrované po 10 m; 100 m² (V) | [D11] |
| Dilatace stavby | musí projít i podhledem | [D11] |
| Tmelení | Q1 až Q4 (Q4 = celoplošně, pro boční světlo) | [D11] |
| Břemeno do desky / do roštu | 6 / 10 kg na metr | [D11] |

Napojení na stěnu má tři obvyklé podoby: pevné zatmelené, s obvodovým UD profilem a se stínovou spárou
([Rigips, detaily](https://www.rigips.cz/clanky/vybrane-detaily-podhledu/)).

**Revizní dvířka:** od 100 × 100 do 600 × 600 mm (V); pro přístup rukou i tělem se doporučuje 400 a víc
([vapostav](https://vapostav.cz/radce/revizni-dvirka-do-sadrokartonu/)).
**Vlhko:** třídy podle zatížení vodou a impregnované desky ([Rigips](https://www.rigips.cz/desky-do-vlhkeho-prostredi/)).
**Akustika:** děrované desky potřebují profily nejvýš po 320 mm a nad sebou textilii ([D11]).
**Kazety:** hlavní T profily po 1 200, příčné po 600 mm, po obvodu L profil, snížení kolem 100 mm (slabý zdroj).

### Podkroví

Profily nejvýš po 500 mm, závěsy a krokve nejvýš po 1 200 mm ([RP], [RM]). Kolínko (svislá stěnka pod šikminou) má
samostatný rošt. Spára mezi šikminou a kolínkem se dělá pružně, aby pohyb krovu neudělal trhlinu ([D61]).

### LED kaslíky a záclony

| Údaj | Hodnota | Zdroj |
| --- | --- | --- |
| Mezera mezi kaslíkem a stropem nad ním | aspoň 100, raději 150 mm a víc | [lxf](https://www.lxf.cz/neprime-osvetleni-stropu-led-paskem/) |
| Lem má být ve výšce pásku, aby pásek nebyl vidět a nedělal stín | – | tamtéž |
| Šířka kapsy / hloubka police pro pásek | 70–100 / 40–60 mm | [cestopisec](https://www.cestopisec.cz/neprime-led-osvetleni-v-obyvaku-sadrokartonova-rimsa-profily-a-montaz-krok-za-krokem/) |
| Hotový záclonový kaslík: čelo / od stěny | 50–200 / 100–250 mm | [easyboard](https://easyboard.cz/sadrokartonova-garnyze-2bm/ks/p822564) |
| Osa kolejnice od stěny | 70 nebo 100 mm | [superstin](https://www.superstin.cz/zaclonova-kolejnice-forest-ks-recess-do-sadrokartonu) |
| Výchozí šířka 150 na jednu, 200 na dvě kolejnice | – | (vlastní) z předchozích dvou řádků |
| Ohyb desky 12,5 za sucha / za mokra | poloměr od 2 750 / 1 000 mm | [D19] |
| Ohyb desky 6,5 za sucha / za mokra | poloměr od 1 000 / 300 mm | [D19] |

## 3. Jak vypadá skutečný výkres podhledů

Prohlédnuto osm veřejně dostupných sad; obrazově zkontrolovány Kolín, Ohaře a Výmar, u ostatních obsah výkresu.

| Sada | Co na ní je |
| --- | --- |
| [Kolín](https://zakazky.mukolin.cz/document_1952/e8c7bd85c85d8493014fb4240ae311a6-11_podhledy-pdf) | podhled jemnou šikmou šrafou, popis „zavěšený podhled +2,600“, kód v kroužku |
| [Ohaře](https://www.ohare.cz/e_download.php?file=data/editor/206cs_12.pdf&original=V%C3%BDkres+-+D-1-1-b_11+-+Podhledy.PDF) | „Půdorys podhledů nad 1.NP“ 1 : 50, výška v rámečku, štítek typu, výkaz podhledů, skladba 1 : 25 |
| [Opava](https://media.b2m.cz/inquiries/698_files/28df65bd14f7042455f69a04c9260d6e.pdf) | 1 : 100, typy barvou, světlá výška, detaily, svítidla, vzduchotechnika, hlásiče, revizní otvory, dilatace |
| [Výmar](https://schulbauopensource.de/data/documents/weimar/02_planung/planung_architektur/lph_5/150_deckenspiegel/sos-wei-lph5-architektur-158-lernhaus-1-9-deckenspiegel-og2.pdf) | osa začátku kladení kazet, zbytky u stěn, svítidla žlutě, záclona vlnovkou na kolejnici, revize |
| [Kitchener](https://ggcontracting.ca/wp-content/uploads/2025/04/02-Drawings-1.pdf) | severoamerický „reflected ceiling plan“, výška v oválu |
| [ZČU](https://zakazky.zcu.cz/document_25216/21125ba585a9d134d-priloha-di-04_-vykres-c-58_specifikace-podhledu-pdf) | tabulka typů podhledů |
| Interiéry: [Interiér roku](https://www.interioraward.cz/wp-content/uploads/2025/03/23-02-02_PROJEKTOVA-DOKUMENTACE.pdf), [CO architects](https://www.coarchitects.cz/files/realizacni-dokumentace-interier-vzor.pdf) | bez samostatného výkresu podhledů, LED žlutou čarou v půdorysu nebo pohledech |

Společné rysy:

- **Orientace je vždy stejná jako u půdorysu.** Strop se kreslí, jako by se odrážel v zrcadle na podlaze. Pohled zdola
  by měl prohozenou levou a pravou stranu. Zrcadlené promítání zná i ISO 5456-2 čl. 5.4
  ([ukázka normy](https://cdn.standards.iteh.ai/samples/11502/b576be294da54eaab2b3b3fa748b8d1d/ISO-5456-2-1996.pdf)),
  německý Deckenspiegel popisuje [Baukobox](https://baukobox.de/wissen/101-deckenspiegel).
- Výška je v rámečku, měřená od čisté podlahy. Typ je krátký štítek a skladba je v legendě.
- Měřítko 1 : 50, velké stavby 1 : 100, detaily 1 : 20 až 1 : 5.
- Dveře jsou vidět jen jako otvor, nábytek buď chybí, nebo je slabě.
- Vyhláška 131/2024 Sb. příl. 8 výkres podhledů samostatně nejmenuje, spadá pod půdorysy, detaily a kladečské plány
  ([text](https://www.zakonyprolidi.cz/cs/2024-131)).

## 4. Jak se podhled vykazuje a objednává

- Plocha v m² **v rozvinutém tvaru**, tedy i se svislými čely. Otvory se odečítají až nad 2 m². Dilatace, lišty a
  napojení v metrech, dvířka v kusech, dvě desetinná místa. Zdroje:
  [Cech suché výstavby](https://www.cechsv.cz/wp-content/uploads/2025/07/1.-Vseobecne-podminky-pri-montazi-suche-vystavby-_form_0925.pdf),
  [ÚRS](https://www.cs-urs.cz/jak-se-meri-plocha-u-konstrukci-suche-vystavby-2/).
- Rozpočtové položky ceníku 763 z veřejných soupisů prací
  ([1](https://zakazky.usti.cz/document_24373/4faaef568f0c6b6f7f94e8b67e0ed170-smlouva-o-dilo-an-pdf),
  [2](https://zakazky.usti.cz/document_27501/a3156aeac74e60b683848d489dfb2041-smlouva-o-dilo-an-pdf),
  [3](https://smlouvy.gov.cz/smlouva/soubor/34771723/KUJIXP1S8457.pdf?backlink=8vnyx),
  [4](https://smlouvy.gov.cz/smlouva/soubor/11979183/prilohySML8200022519.pdf)):

| Položka | Co to je | Jednotka |
| --- | --- | --- |
| 763131411, 441, 451 | podhled podle skladby | m² |
| 763131721, 722 | změna výšky do 0,5 m / přes 0,5 m | m |
| 763131713 | napojení na jinou konstrukci | m |
| 763131761 | příplatek za plochu do 3 m² | m² |
| 763131771, 772 | tmelení Q3 / Q4 | m² |
| 763131911 | otvory pro svítidla | ks |
| 763164531 | kaslík tvaru L | m |
| 763172352 až 354 | revizní dvířka | ks |
| 763135102 | kazetový podhled | m² |

- Řemeslník cení kaslík za běžný metr podle počtu stran ([topremeslo](https://www.topremeslo.cz/cenik-montaz-sadrokartonu/)).

## 5. Jak to dělají jiné programy

| Program | Jak podhled vzniká | Co lidem vadí |
| --- | --- | --- |
| Revit | klik do místnosti nebo náčrt, výška od podlaží; umí ohraničit místnost a zmenšit její objem ([nápověda](https://help.autodesk.com/view/RVT/2026/ENU/?guid=GUID-5BD1C889-6351-4AB8-BAB1-D9257E28C62A)) | čelo mezi dvěma výškami ani kaslík nemá, obchází se stěnou nebo vlastním tvarem, a pak nejde vykázat; svítidla se smažou nebo posunou s podhledem; dvojité čáry; potíže s rastrem (V, fórum Autodesk: td-p/9449746, m-p/5943500, td-p/9199005, td-p/7621379, td-p/8837089, idi-p/12641353) |
| Archicad | samostatný nástroj jsme nenašli, používá se deska, střecha nebo nosník | zóna podhled z desky nepozná, světlá výška se píše ručně (V, fórum Graphisoft: td-p/693793, idi-p/676560, idi-p/604145) |
| Chief Architect | nejblíž našemu zadání: „Make Tray Ceiling in Room“, zadá se hloubka a šířka od stěny, lišty a světelný pásek ([návod](https://www.chiefarchitect.com/support/article/KB-00201/creating-a-tray-ceiling.html)) | svislé čelo jde upravit jen omezeně |
| pCon, ARCHLine.XP, Vectorworks | mají nástroj podhledu, podrobně neprověřeno | – |

Poučení pro nás: (1) čelo a kaslík musí být součást podhledu a musí jít vykázat, (2) světlo nesmí zmizet s podhledem,
(3) místnost se musí o podhledu dozvědět sama.

## 6. Jak podhled zapisuje IFC

- Prvek `IfcCovering` druhu `CEILING`, lišta `MOLDING`
  ([popis](https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/IfcCovering.html)).
- Vztah k místnosti `IfcRelCoversSpaces` je ve verzi 4.3 zastaralý, prvek se zařadí přímo do místnosti
  ([popis](https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/IfcRelCoversSpaces.html)).
- Vlastnosti `Pset_CoveringCommon`, `Pset_CoveringCeiling`, množství `Qto_CoveringBaseQuantities`. U místnosti
  `Height` = výška ke konstrukci, `FinishCeilingHeight` = výška k podhledu, jen když je všude stejná.

## 7. Co se nepodařilo ověřit

- Aktuální česká vydání technických listů Knauf (web vracel chybu). Míry jsou z německého vydání 2015 a z listů
  zveřejněných u prodejců. **Před zadáním na stavbu platí list výrobce.**
- Aktuální znění ČSN 73 4301 a text ČSN 01 3420 čl. 6.10 a 6.11 (placené).
- Šířka stínové spáry a kluzné mezery, odstup izolace od svítidel, zóny v koupelně, napínané stropy, rozměry nosníků
  T15 a T24, napojení na kleštiny.
- Cena za metr LED a čela, obvyklý prořez desek.
- Zda Archicad 27 až 29 podhled jako nástroj přidal. Vlákna na fórech Autodesk a Graphisoft jen z výtahů.
