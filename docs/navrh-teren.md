# BIM-light – Terén: průzkum a návrh

**Stav: schváleno (uživatel 2026-12-23), hotové etapy v `STAV-teren.md`.** Průzkum, specifikace a maketa,
doplněno týž den o zaměření v DXF a zemní práce. Maketa: [artifact](https://claude.ai/artifact/6emxR8UvnJGXARZ9ReMJbY), popis obrazovek
`maketa-teren.md`. Zemní práce a výkres výkopů mají vlastní část: `navrh-teren-zemni-prace.md`.
Navazuje na rozhodnutí v `rozhodnuti-prvky-stavby.md` kap. 12 (terén a zemní práce) a na základ 17 (poloha
v S-JTSK, ±0,000 v Bpv). Stav kódu: `main` 8187b0bc8, formát dat 151.

## 0. Shrnutí

**Dnes program terén nemá.** Umí jen napsat čísla rostlého a upraveného terénu (RT, UT) k rohu domu a ukázat je
v řezu. Čáru terénu, vrstevnice, situaci ani objem výkopu nespočítá.

**Co navrhuji.** Terén bude prvek modelu jako stěna nebo střecha. Vznikne dvěma cestami, které jdou spojit:

- **Z ČÚZK** (státní zeměměřický úřad): zadáš adresu nebo parcelu, zvolíš čtverec okolí a program stáhne výšky,
  hranice parcel a letecký snímek. Zdarma a bez přihlášení. Výšky jsou orientační (chyba kolem 0,2 až 0,3 m).
- **Ze zaměření geodeta:** seznam bodů (TXT, CSV) nebo výkres DXF, obojí rovnocenně. Ve výkresu bývá bod plochý
  a výšku má jen napsanou vedle. Program body s výškami spojí, ukáže, co přečetl, a co nesedí, dá rozhodnout tobě.

Když máš obojí, na pozemku platí geodet, okolo ČÚZK a přechod je plynulý.

**Dva stavy terénu.** *Rostlý* je ten dnešní. *Upravený* vznikne, když do něj vložíš plošinu, svah nebo zídku.
Upravený terén se nekreslí ručně: změníš výšku plošiny a svahy, vrstevnice, řez, kóty i objemy se přepočítají.

**Co z toho uvidíš:** vrstevnice v půdorysu, čáru terénu v řezu a pohledu (rostlý čárkovaně, upravený silně plně,
pod ním šrafa zeminy), dům ve svahu ve 3D, koordinační situaci s parcelami na výkrese a výkaz zemních prací.

**Data zůstanou v projektu.** Po stažení jde všechno bez internetu a výpadek ČÚZK rozdělanou práci neovlivní.

**Etapy:** T1 terén z ČÚZK a ze zaměření (seznam bodů i DXF) · T2 terénní hrany z výkresu · T3 upravený terén · S1,
S2 situace (`navrh-situace.md`, místo zrušené T4) · V1 až V4 výkopy, jejich výkresy a objemy. Situaci jsem dal před objemy, protože ji povolení stavby
potřebuje vždy.

## 1. Co v programu je a na co se naváže

| Dnes | Kde | Co s tím |
| --- | --- | --- |
| Kóta terénu u rohu stěny, čísla RT a UT ručně | `core/src/level-dim/terrain.ts` | zůstane; číslo se nově vezme z terénu, ruční přepis dál možný |
| Praporky RT a UT v řezu | `level-dim/terrain-section.ts` | sednou na čáru terénu |
| Poloha stavby: S-JTSK, natočení k severu, ±0,000 v Bpv | příkaz `project.setGeoreference` | použije se beze změny, průvodce ji jen vyplní |
| Kategorie `terrain` a `earthwork`, vrstvy „Terén“ a „Zemní práce“ | `model/categories.ts`, `style/presets/layers.ts` | připravené, dosud bez prvků |
| Šrafa „Terén (zemina)“ | `hatch/library/zeminy.ts` | šrafa pod čárou terénu |
| Složka „Situační výkresy“ (C) | `sheet/folders.ts` | sem přijde situace |
| Čtení DXF | `core/src/dxf/` | hladiny, bloky, atributy a texty se využijí; výšku Z zahazuje a samotné body (POINT) nečte, to se doplní |
| Předmět ze sítě do 20 000 trojúhelníků | `mesh/types.ts` | terén bude mít vlastní, rychlejší cestu |

## 2. Průzkum praxe

Značka **[N]** = nenašel jsem doklad, jde o můj úsudek. Ostatní tvrzení mají odkaz na zdroj.

### 2.1 Jak to dělají jiné programy

- **Revit (Toposolid).** Terén z hranice a bodů, z DWG/DXF nebo z CSV
  ([import](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-Model/files/GUID-A1E1DE84-29AE-4B99-B377-091C0AC45249.htm)).
  Upravený terén je druhá kopie a původní se označí jako zbouraný
  ([Graded Region](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-Model/files/GUID-31E2EF0E-875C-4A68-958E-A06E5F2C0838.htm)).
  Výkop umí od verze 2025, podlaha ale kope jen po svůj horní líc
  ([Excavate](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-Model/files/GUID-21047A44-6030-49E8-B1B9-03366EA6A0C2.htm)).
  Výchozí strop je 20 000 bodů
  ([limity](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-Model/files/GUID-E2E75A78-B698-4518-A5AE-29BFF2BC2688.htm)).
- **Archicad (Mesh).** Síť z bodů geodeta v TXT; ptá se na jednotku a na nadmořskou výšku nuly projektu
  ([import](https://help.graphisoft.com/AC/29/INT/_AC29_Help/120_Interoperability/120_Interoperability-7.htm)).
  V půdorysu ukáže jen obrys a hřebeny
  ([zobrazení](https://help.graphisoft.com/AC/30/INT/Topics/040_ElementsVB/040_ElementsVB-135.html)), vrstevnice
  uživatelé obcházejí. Výkop je díra v síti nebo odečtení těles
  ([otvory](https://help.graphisoft.com/AC/28/INT/_AC28_Help/040_ElementsVB/040_ElementsVB-134.htm)).
- **Vectorworks.** Nejbližší tomu, co chceme: jeden model, stav původní a navržený, mezi nimi plošiny, svahy
  a opěrné hrany; objem je rozdíl obou
  ([princip](https://app-help.vectorworks.net/2026/eng/VW2026_Guide/SiteModel1/Concept_Site_model_modification.htm)).
- **Allplan.** Lomová hrana je povinná hrana sítě
  ([hrany](https://help.allplan.com/Allplan/2026-1/1033/Allplan/6887.htm)); řez ukáže víc stavů terénu najednou
  ([řez](https://help.allplan.com/Allplan/2026-1/1033/Allplan/6865.htm)).

**Co z toho beru:** zdroj jsou body, hrany a hranice, síť se vždy dopočítá. Úpravy jsou objekty nad rostlým terénem,
ne druhá ruční kopie. Povinné hrany hned od začátku. Vypuštěné body program vždy ohlásí.

### 2.2 Co předává český geodet

- **Balík** bývá výkres DWG nebo DGN a k němu TXT se souřadnicemi, někdy PDF
  ([příklad poptávky](https://www.nejremeslnici.cz/reference/534042-vyskopis-a-polohopis)). **Odpověď uživatele
  (23. 12. 2026):** chodí seznam bodů i DXF a v DXF jsou body ve 2D s výškou napsanou u nich. To je hlavní případ.
- **Seznam bodů** má pořadí číslo, Y, X, výška a případně kód
  ([ČVUT](https://k154.fsv.cvut.cz/wp-content/uploads/2025/03/tachymetrie_2025_V1.pdf),
  [ČÚZK](https://cuzk.gov.cz/DMVS/Metodika/Metodika_pro_geodety_k_aktualizaci_DTM_v2-2_final.aspx)). Čísla bodů mají
  nuly na začátku (001120005), proto se čtou jako text.
- **Výška ve výkresu** má tři podoby: hlavní je
  [text v nulové výšce](https://web.archive.org/web/2025/https://www.cadforum.cz/cz/prevod-textu-s-vyskami-na-3d-body-zamereni-tip6755),
  vedle ní [atribut bloku](https://web.archive.org/web/2025/https://www.cadforum.cz/cz/jak-dostat-bloky-do-z-souradnice-dane-atributem-tip7363)
  a skutečné Z.
  Celostátní standard vrstev jsem nenašel **[N]**.
- **Souřadnice S-JTSK** jsou v seznamech kladné ([EPSG 5513](https://epsg.io/5513)), v CADu a ve službách ČÚZK záporné
  ([EPSG 5514](https://epsg.io/5514)). V celé republice platí, že X je větší než Y
  ([Křovákovo zobrazení](https://cs.wikipedia.org/wiki/K%C5%99ov%C3%A1kovo_zobrazen%C3%AD)). Prohozené osy se tedy poznají
  jistě.
- **Výšky** mají být v Bpv. Starý systém Jadran je o 0,35 až 0,42 m výš
  ([Bpv](https://cs.wikipedia.org/wiki/Balt_po_vyrovn%C3%A1n%C3%AD)).

### 2.3 Jak se terén kreslí v české dokumentaci

- **Vyhláška 131/2024, příloha 1** ([znění](https://www.zakonyprolidi.cz/cs/2024-131)): koordinační situace C.3
  v měřítku „maximálně 1 : 200“, se stávajícím výškopisem, nadmořskou výškou podlahy 1. NP a výškou upraveného terénu.
  Situace C.2 je na podkladu katastrální mapy. Bilance zemních prací patří do souhrnné zprávy.
  Vyhlášku od 1. 1. 2027 ruší zákon 215/2026, viz `navrh-teren-zemni-prace.md` kap. 2.2.
- **Situace úprav terénu podle [výuky FA ČVUT](https://www.fa.cvut.cz/studium/predmety/pozemni-stavitelstvi-ii/cviceni/2122-ps2-7ul_situace.pdf):**
  výškopis hnědě, návrh červeně, svah čárkami od horní hrany, výšky terénu na 2 desetinná místa, ±0,000 na 3.
- **Vrstevnice:** každá pátá silnější a popsaná v přerušení
  ([ČVUT](https://k154.fsv.cvut.cz/wp-content/uploads/2022/01/tachymetrie_zadani.pdf)); u malého pozemku i po 0,2 m
  ([ČVUT](https://k154.fsv.cvut.cz/~skorepa/U_7.pdf)).
- **Zkratky:** skutečná C.3 z Prahy 4 používá [PT a UT](https://zakazky.praha4.cz/file/u79BfP5plrge1T1pbxsh2WnyD3pQ==/LHOTKA_DPS_SITU-C_3.pdf).
  Zkratku RT jsem v otevřených zdrojích nenašel **[N]**. Slova zůstanou nastavitelná jako dnes.
- **Rostlý čárkovaně, upravený plně:** závazné pravidlo jsem nedoložil **[N]**, norma ČSN 01 3420 je placená. Beru to
  jako výchozí styl podle zadání. Změní se na jednom místě.

### 2.4 Data ČÚZK, ověřeno zkouškou 23. 12. 2026

Zkoušel jsem veřejné místo: Riegrovy sady v Praze. Všechny služby odpověděly bez klíče a dovolují volání z webové
stránky (povolení CORS), takže nepotřebujeme vlastní server.

| Data | Služba | Co jsem naměřil |
| --- | --- | --- |
| Výšky DMR 5G (státní výškový model) | [ImageServer](https://ags.cuzk.gov.cz/arcgis2/rest/services/dmr5g/ImageServer?f=pjson) | mřížka po 2 m, výšky v Bpv; 500 × 500 m za 0,2 s (264 kB), 2 × 2 km za 0,8 s |
| Letecký snímek | ortofoto MapServer | JPG do 4096 px |
| Hranice a čísla parcel | RÚIAN, vrstva Parcela | obrysy jako čáry, ~0,1 s |
| Adresa nebo parcela → poloha | RÚIAN, vyhledávací služba | adresa i dotaz katastrální území + číslo |
| Katastrální mapa jako obrázek | WMS | záloha tam, kde digitální mapa chybí |

- **Přesnost výšek:** 0,18 m v otevřeném terénu, 0,30 m v hustém porostu, v 95 % případů do dvojnásobku. ČÚZK
  doporučuje pro projektování doměření
  ([technická zpráva](https://geoportal.cuzk.gov.cz/Dokumenty/TECHNICKA_ZPRAVA_DMR_4G_a_5G.pdf)). Program je proto
  označí slovem „orientační“.
- **Licence:** CC BY 4.0. Musí být uveden zdroj, rok a že jsme data upravili
  ([podmínky](https://cuzk.gov.cz/Predpisy/Podminky-poskytovani-prostor-dat-a-sitovych-sluzeb/Podminky-poskytovani-prostorovych-dat-CUZK.aspx)).
  Číselný limit dotazů není, přetěžování může ČÚZK omezit
  ([podmínky služeb](https://www.cuzk.gov.cz/Predpisy/Podminky-poskytovani-prostor-dat-a-sitovych-sluzeb/Podminky-poskytovani-sitovych-sluzeb-CUZK.aspx)).
- **Pozor:** služba vrátí obrázek i pro místo mimo republiku, a to bez chyby. Program musí polohu a prázdné hodnoty
  hlídat sám.
- **DTM kraje** (digitální technická mapa) se stahuje po registraci a DXF nenabízí
  ([poskytování](https://cuzk.gov.cz/DMVS/Poskytovani-dat.aspx)). V této řadě ji nečteme.

## 3. Návrh: jak se to bude chovat

### 3.1 Vložit terén (průvodce, tři kroky)

1. **Odkud.** *Z ČÚZK:* adresa nebo parcela, čtverec 100, 200, 300 nebo 500 m (výchozí 200 m), zaškrtnout výšky,
   parcely a snímek. Body jsou po 2 m, u 500 m po 3 m. *Ze zaměření:* soubor. *Ručně:* body a čáry nakreslené
   v půdorysu.
2. **Co jsem přečetl** (jen u souboru). U seznamu bodů tabulka bodů se sloupci, které jdou přepnout v hlavičce. Vedle
   ní, co program rozhodl a proč: pořadí os, jednotky, body bez výšky, kódy, které znamenají terénní hranu. U DXF jsou
   místo tabulky čtyři záložky nad kresbou, viz 3.2.
3. **Poloha a napojení.** Body nad leteckým snímkem, výškový rozdíl proti ČÚZK, nadmořská výška ±0,000 a natočení
   k severu. Dům se nehne, terén se posadí pod něj.

**Co se odesílá.** Nic, dokud nestiskneš Enter u adresy nebo tlačítko Stáhnout. Odejde jen hledaný text a výřez mapy,
a to jen na ČÚZK. Našeptávač při psaní proto není.

**Když ČÚZK neodpovídá:** po 20 s program zkusí službu ještě jednou a pak nabídne „Zkusit znovu“ a „Pokračovat bez
výšek“. Projekt se nezmění a co už se stáhlo, zůstane do zavření okna. Uložená data program nikdy neobnovuje sám,
jen na tlačítko „Načíst znovu“.

### 3.2 Zaměření: co program pozná a nabídne

| Záludnost | Jak ji pozná | Co udělá |
| --- | --- | --- |
| Prohozené Y a X | větší číslo je vždy X | srovná, řekne to |
| Záporné souřadnice | znaménka sloupců | převede |
| Zrcadlený nebo otočený výkres | poloha proti mapě | nabídne otočení nebo zrcadlení |
| Milimetry místo metrů | řád čísel | přepočítá, ukáže rozměr |
| Zkrácené nebo místní souřadnice | řád nesedí na S-JTSK | zeptá se na posun, nebo umístí dvěma body |
| Výška 0,00 nebo prázdná | hodnota mimo ostatní | bod nechá v situaci, do terénu ho nedá |
| Střecha, šachta, obrubník | kód, hladina, skok proti sousedům | nabídne vyřazení |
| DWG | přípona | řekne, ať geodet uloží DXF |

V okně je i hotová věta pro geodeta ke zkopírování: *„TXT: číslo, Y, X, výška, kód. S-JTSK, Bpv. DXF stačí 2D, výška
napsaná u bodu; body, výšky a hrany v různých hladinách. Prosím ne DWG.“*

#### Zaměření jako 2D výkres DXF

**Jak program spojí bod s výškou.** Člověk to pozná okem, protože text je u všech bodů stejně posunutý. Program dělá
totéž:

1. **Najde body:** bod (POINT), blok, křížek ze dvou čar nebo malý kroužek, který se opakuje.
2. **Roztřídí texty** podle hladiny, velikosti písma a stylu (TEXT, MTEXT, atribut bloku; i výška rozdělená na dva texty,
   metry a centimetry). O tom, co jsou výšky, rozhoduje pro celou skupinu, ne pro jeden text:

   | Text | Jak ho pozná |
   | --- | --- |
   | Výška | 1 až 3 desetinná místa (tečka i čárka), hodnoty blízko sebe a plynulé mezi sousedy |
   | Číslo bodu | celé číslo, neopakuje se, tvoří řadu, může mít nuly na začátku |
   | Parcela | zlomek (123/4), jednotlivě a větším písmem |
   | Průměr, materiál potrubí | DN, Ø, PE, PVC |
   | Kóta | je to kóta CADu, nebo text na kótovací čáře |

3. **Najde posun,** který se mezi body a texty nejčastěji opakuje, v násobcích výšky písma a ve směru textu. Umí i text
   přímo na bodě, kde bod nahrazuje desetinná tečka.
4. **Spojí je jeden k jednomu.** Zbylým bodům zkusí nejbližší volný text, protože geodet texty občas odsune, aby se
   nekryly. Tyhle dvojice jsou modré a potvrdíš je najednou.
5. **Doplní stovky metrů** u zkrácených výšek (49.57 → 249,57) podle ČÚZK a řekne to. Bez internetu se zeptá.

**Co nesedí, ukáže a čeká.** Záložka *K vyřešení*: klik na řádek najede v kresbě na místo a nabídne odpovědi.

| Problém | Co nabídne |
| --- | --- |
| Bod bez výšky | zapsat, vynechat |
| Dva texty u jednoho bodu | první, druhá, vynechat; nebo hlava a pata zídky |
| Výška mimo sousedy i ČÚZK | opravit (u rozdílu přesně 10 nebo 100 m navrhne číslo), nechat, vynechat |
| Text jako výška, ale bez bodu | vytvořit bod, není to výška |
| Dva body na stejném místě s různou výškou | která platí, nebo zídka |

**Nic se nedoplňuje potichu.** Nevyřešené body do terénu nevstoupí a zůstanou v situaci se značkou. U každé výšky je
uložené, odkud je: text, atribut, Z, nebo ručně, a původní znění textu. Skok přes hranu nebo zídku se za chybu nepočítá.

**Když se vzor nenajde** (posun sedí u méně než 60 % bodů), program nehádá. Požádá: „klikni na jeden bod a na jeho
výšku“ a zbytek dohledá podle něj. Stejně jde spojit kterýkoli bod ručně.

**Vyzkoušeno na vymyšlených datech.** Zkušební program jsem pustil na 25 souborů s 1 373 body, 8 % odsunutých textů
a třemi chybami v každém: 87 % bodů spojil sám, 8 % dal k potvrzení, všech 75 chyb našel a potichu se nespletl. U
čtyřikrát hustších bodů, kde se texty kryjí, se potichu spletl u 6 ze 4 212 bodů, při 20 % odsunutých textů u jednoho z
1 373. Proto je vždy vidět i barevná kresba. Na skutečném souboru to vyzkoušené není.

**Hrany ve výkresu jsou také ploché.** Výšku dostanou z bodů, které na nich leží (odchylka do 5 cm, jde změnit):

- vrchol na bodě má jeho výšku; bod mezi vrcholy se do hrany vloží,
- mezi dvěma známými výškami čára klesá rovnoměrně, takový vrchol je označený jako dopočtený,
- **za posledním známým bodem program výšku nehádá:** hranu uřízne, nebo ji na tvůj pokyn vezme z okolí či zapíšeš,
- hrana s méně než dvěma výškami zůstane jen podkladem,
- **zídka a obrubník** mají horní a dolní výšku. Vzniknou ze dvou souběžných čar, ze dvou výšek u bodu, nebo z jedné
  čáry a zapsané výšky zídky; v terénu jsou to dvě hrany těsně vedle sebe,
- šrafy svahu a značky se vynechají, zkřížené hrany s různou výškou ohlásí.

**Porovnání s ČÚZK** je záložka *Proti ČÚZK*: body barevně nad snímkem a sloupečky, kolik bodů se liší o kolik.

| Co vyjde | Co to nejspíš je |
| --- | --- |
| Obvyklý rozdíl do 0,3 m | sedí, přesnost ČÚZK |
| Všechny body o 0,35 až 0,42 m výš | starý systém Jadran; nabídne posun celého souboru |
| Všechny o stejné jiné číslo | místní nebo zkrácené výšky; zeptá se |
| Jednotlivé body mimo (o víc než 0,6 m a víc než trojnásobek obvyklé odchylky) | překlep, šachta, výkop; po jednom |

ČÚZK je jen kontrola. Terén se mohl od měření z letadla změnit, proto program rozdíl nikdy neopraví sám.

### 3.3 Spojení zaměření s okolím bez skoku

Uvnitř hranice zaměření platí **jen** body geodeta. Venku platí ČÚZK. Na hranici program zjistí výškový rozdíl a ten
v pásu 10 m kolem pozemku rozpustí do nuly. Body geodeta se nikdy nemění. Hranici tvoří obal bodů a jde překreslit;
dlouhé trojúhelníky na okraji (nad 15 m) se odříznou. Je-li obvyklý rozdíl větší než 0,3 m, program upozorní.

### 3.4 Rostlý terén, hrany a vrstevnice

- **Terénní hrana** (povinná hrana) je zlom: horní hrana svahu, kraj cesty, zídka. Trojúhelníky přes ni nepřejdou,
  jinak by ji síť „uřízla“. Vznikne z kódu bodů, z DXF nebo nakreslením.
- **Vrstevnice** se počítají, neukládají. Interval má styl pohledu: výchozí 0,5 m pro 1 : 200 a podrobnější, 1 m pro
  hrubší. Volby 0,2 · 0,25 · 0,5 · 1 · 2 m. Každá pátá je silná s výškou v přerušení čáry.
- **Půdorys podlaží** ukazuje terén jen u podlaží, které je u země (výchozí 1. NP), jde vypnout ve vrstvách.
- Terén se vybírá klikem na vrstevnici nebo okraj, ne na prázdnou plochu, aby nepřekážel výběru stavby.

### 3.5 Upravený terén: plošiny, svahy, zídky

- **Plošina:** obrys, výška (od ±0,000), případně spád v procentech, sklon svahu dolů a nahoru. Výchozí obrys vznikne
  z domu s odstupem 1,5 m, výška 0,15 m pod podlahou, svah 1 : 2 (na 1 m výšky 2 m do dálky).
- **Svah končí tam, kde potká rostlý terén.** Čáru dotyku spočítá program. Za hranicí pozemku se zbarví červeně
  a program upozorní.
- **Zídka místo svahu:** u hrany plošiny se terén zalomí svisle. Konstrukci zídky kreslíš jako běžnou stěnu.
- **Čára s výškami:** pro cestu nebo rampu, na koncích výška, terén mezi nimi klesá rovnoměrně.
- Když se dvě úpravy kryjí, platí ta níž v seznamu. Pořadí jde změnit.

V ukázkovém domě dá plošina −0,150 výkop 40 m³ a násyp 186 m³, plošina −0,600 výkop 109 m³ a násyp 91 m³. Právě tohle
rozhodování má program ukázat hned při tažení.

### 3.6 Dům v terénu a stavební jáma jsou dvě věci

- **Místo pro dům** vzniká samo a nic nestojí: zemina se nekreslí uvnitř stavby a v řezu začíná pod nejnižší
  konstrukcí. Nejde o výkop, jen o správný obrázek hotové stavby.
- **Stavební jáma** je samostatný prvek zemních prací: počítá se do objemů a má vlastní výkres. V běžném řezu se
  nekreslí. Kope se vždy po **spodní** líc skladby, na rozdíl od Revitu. Jámy, rýhy, patky, ornice, násypy, jejich
  objemy a výkresy popisuje `navrh-teren-zemni-prace.md`.

### 3.7 Objemy

Výkaz *Zemní práce* popisuje druhá část. Plošina ukazuje výkop a násyp hned při tažení. Výkaz uvede, z čeho terén je;
z ČÚZK jsou objemy jen orientační (0,2 m na 300 m² je 60 m³).

### 3.8 Řez a pohled

- **Řez:** upravený terén plně perem 0,50, rostlý čárkovaně perem 0,25 i přes dům, pod čárou pruh šrafy 5 mm na
  papíře. Kde se oba terény kryjí, kreslí se jen upravený. Bez úpravy je rostlý terén kreslený plně.
- **Pohled:** čára terénu jde u paty fasády. Kopec mezi pozorovatelem a domem fasádu nezakryje. Části domu pod terénem
  čárkovaně nebo vůbec.
- Obojí jde přes funkci grafiky a styl pohledu (základy 11, 32), bez pevných čísel v kódu.

### 3.9 Kóty RT a UT z terénu

Kóta u nároží bude mít volbu *z terénu* (nová výchozí, když terén existuje) nebo *ručně*. Ručně zadané číslo program
nikdy nepřepíše. Liší-li se od terénu o víc než 0,05 m, ukáže to v kontrole. V řezu, pohledu a situaci půjde terén
okótovat v kterémkoli bodě čáry. V situaci je výška nadmořská na 2 místa, v půdorysu a řezu od ±0,000 na 3.

### 3.10 Situace na výkrese

Nový druh pohledu **Situace**: pohled shora se severem nahoře, bez řezu budovou. Obsahuje parcely s čísly, vrstevnice,
svahy, obrys stavby s ±0,000, zpevněné plochy, odstupy od hranic, legendu a severku. Řešený pozemek vybereš klikem na
parcelu. Podklady (parcely, vrstevnice, snímek) jdou vypínat. Na výkres se sama doplní věta „Podklad: ČÚZK, 2026,
CC BY 4.0, upraveno“. V PDF je snímek obrázkem, čáry a texty zůstanou ostré. Parcely ČÚZK mají na povolení stavby
jen informační hodnotu; z čeho kreslit výkres C.2, řeší `navrh-situace.md` kap. 3.

## 4. Datový model ve tvaru IFC

| Věc v programu | IFC | Proč |
| --- | --- | --- |
| Pozemek: hranice, parcely, podklady | **IfcSite** | terén patří pozemku, ne podlaží ([IfcSite](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcSite.htm)) |
| Rostlý a upravený terén | **IfcGeographicElement**, typ TERRAIN | přesně pro to je určený ([popis](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcGeographicElement.htm)); Revit zapisuje méně přesné NOTDEFINED |
| Výkop: jáma, rýha, patka, zářez, ornice | **IfcEarthworksCut** | ubírá terénu jako otvor stěně, viz zemní práce kap. 4 |
| Násyp, zásyp | **IfcEarthworksFill** | hmota, která přibyla |
| Geologické vrstvy (IfcGeotechnicalStratum) | nepoužijeme | je to pro geotechnický průzkum, ten do programu nepatří |

- Export geometrie jako běžná trojúhelníková síť. Zvláštní síť terénu (IfcTriangulatedIrregularNetwork) není v žádné
  standardní podmnožině IFC, jiné programy by ji nepřečetly. Do IFC2x3 jde terén jako geometrie IfcSite.
- **Rostlý terén** = zdroje + hrany + hranice zaměření. Zdroje jsou v metrech S-JTSK a s výškou v Bpv, tak jak přišly.
  Oprava polohy stavby proto pohne terénem vůči domu, ne naopak.
- **Upravený terén se neukládá.** Je to vždy rostlý terén a seznam úprav (základ 4: geometrie se dopočítá).
- **Úpravy a výkopy** jsou v souřadnicích stavby v milimetrech. Když se stavba posune po pozemku, jdou s ní.
- **Příprava na výkopy:** rostlý terén má vlastní `globalId`, žádná úprava ho nepřepíše a dotaz na výšku má od T1a
  parametr stavu (rostlý / vykopaný / upravený).
- Terén nemá podlaží ani typ se skladbou. Dnešní společný základ prvku obojí vyžaduje, proto bude terén samostatný
  seznam u pozemku, ne další druh stěny. Vrstvu, stav (stávající / nový), zámek a přepis vzhledu mít bude.

```text
site: { id, globalId, name,
  boundary?: { parcelIds, ring },
  parcels: [{ id, cislo, ku, ring[], areaM2, zdroj }],
  terrain?: { id, globalId, layerId, sources[], breaklines[], surveyBoundary, blend: 10, maxEdge: 15 },
  grading: [{ id, globalId, kind: 'pad' | 'line' | 'wall', … }],          // T3
  earthworks: [{ id, globalId, kind, mark, … }],                         // V1, samostatné prvky
  images: [{ id, zdroj, stavK, rozsah, soubor }] }                       // S1
source: { kind: 'grid', x0, y0, krok, sloupcu, radku, vyskyCm (zakódovaně), zdroj, rok, stazeno }
      | { kind: 'points', soubor, body: [cislo, x, y, z, kod, puvodVysky, puvodniText, stav],
          cteni?: { hladiny: { nazev: role }, posun, zaklad, posunVysek } }   // pro „Načíst znovu“
      | { kind: 'manual', … }
```

## 5. Rozsah, velikost a rychlost

- Mřížka hustší než 2 m nemá smysl, služba ji neposkytuje. Okolí 200 × 200 m je 10 201 bodů.
- **Uložení:** výšky v centimetrech jako celá čísla, 200 × 200 m asi 27 kB, 500 × 500 m po 3 m asi 75 kB. Snímek
  200 × 200 m asi 300 kB. Snímky leží v souboru projektu zvlášť, aby je Zpět a průběžné ukládání nekopírovaly.
- **Strop** 40 000 bodů v jedné síti. Větší seznam program zředí tam, kde je terén rovný (odchylka do 2 cm), a řekne,
  kolik bodů vynechal. Hrany nikdy neředí.
- **Síť:** knihovny [Delaunator](https://github.com/mapbox/delaunator) a
  [Constrainautor](https://github.com/kninnug/Constrainautor) (povinné hrany), obě s volnou licencí ISC, dohromady asi 8 kB.
  Zkřížené hrany a shodné body musí předem vyčistit náš kód, jinak druhá knihovna selže.

| Naměřeno (tento počítač) | Síť | 2 000 povinných hran | Vrstevnice po 0,5 m |
| --- | --- | --- | --- |
| 10 000 bodů | 9 ms | 2 ms | 6 ms |
| 40 000 bodů | 20–25 ms | 3–5 ms | 10 ms |
| 100 000 bodů | 60 ms | 13 ms | 27–34 ms |

Terén se tedy může přepočítat i při tažení plošiny. Objemy se dopočítají po puštění myši.

## 6. Etapy

Každá etapa je samostatně použitelná, za přepínačem `?flags=teren`, s ukázkovou scénou a nápovědou. Změna formátu
dat jde podle pravidel přes náhled `nahledy/teren-…`, pokaždé +1 a bez převodu starších souborů.

**Proč tohle pořadí.** Etapa 1 je velká, dělím ji na tři kroky. Koordinační situaci chce povolení stavby vždy, výkres
výkopů až prováděcí dokumentace. Plošina (T3) je před situací, protože C.3 musí ukázat výšky upraveného terénu. Výkopy
(V1 až V4) jdou po situaci; V1 potřebuje jen T1a a T1b, takže je lze i předsunout.

### T1a Terén z ČÚZK a 3D
Formát dat: nový objekt `site` s terénem a mřížkou (+1).
1. Vložím terén pro „Riegrovy sady, Praha“, 200 m. Ve 3D je kopec s domem a v info boxu „ČÚZK, orientační, 2026“.
2. Výška v bodě se od hodnoty, kterou pro něj vrátí služba ČÚZK, liší nejvýš o 5 cm.
3. Odpojím internet, projekt zavřu a otevřu: terén je stejný.
4. Služba neodpoví: do 45 s přijde hláška, projekt je beze změny.
5. Bod mimo republiku: program ho odmítne a nic neuloží.
6. Před stiskem Enter nebo Stáhnout neodejde žádný dotaz (hlídá test).
7. Zpět odebere terén jedním krokem. Změním ±0,000 o 0,5 m: dům stojí, terén se posune o 0,5 m.

### T1b Vrstevnice, řez, pohled a kóty
Formát dat: kóta terénu dostane volbu „z terénu / ručně“, styl pohledu nastavení terénu (+1).
1. Rovina se sklonem 10 % má vrstevnice po 0,5 m přesně 5 m od sebe.
2. Každá pátá je silná a popsaná, popis čte správně nahoru.
3. V řezu je čára terénu v libovolném bodě do 1 mm od výšky, kterou vrátí dotaz.
4. Uvnitř domu není v řezu žádná zemina.
5. V pohledu se čára dotýká fasády v téže výšce jako kóta u rohu.
6. Kóta RT se po výměně podkladu přepíše, ručně zadaná zůstane.
7. PDF a plocha mají stejné čáry.

### T1c Zaměření: seznam bodů, DXF s výškou v textu, spojení s okolím
Formát dat: zdroj „body“ s původem výšky a nastavením čtení (+1).
1. TXT v pořadí Y, X i X, Y dá stejný terén.
2. Čísla bodů zůstanou i s nulami, desetinná čárka i tečka projdou.
3. Bod s výškou 0,00 je v hlášení a není v terénu.
4. Každý bod geodeta má v terénu přesně svou výšku.
5. Na hranici zaměření není skok větší než 1 cm, 10 m za ní platí ČÚZK.
6. Rozdíl +0,40 m na všech bodech vyvolá upozornění na Jadran.
7. Bez internetu jde zaměření vložit také, jen bez mapy a okolí.
8. DXF s plochými body a výškou v textu dá stejný terén jako TXT s týmiž body, ať je text vpravo, vlevo nebo přes bod.
   Hrany jsou zatím jen podklad a okno to řekne.
9. Číslo bodu, parcela 123/4, DN 200 ani kóta 32.50 se nestanou výškou.
10. „49.57“ i „49,57“ je 249,57 a hlášení řekne, že se přičetlo 200 m.
11. Bod bez výšky, dva texty, výška o 10 m jinde a text bez bodu čekají v *K vyřešení* a v terénu nejsou.
12. Kliknu na jeden bod a jeho výšku v souboru bez jasného vzoru: ostatní se dohledají.
13. *Načíst znovu* s novým souborem použije stejné hladiny a zachová moje opravy.

### T2 Terénní hrany z výkresu a další podoby DXF
Formát dat: hrany s původem výšky, zídka a obrubník (+1).
1. Plochá čára, na které leží body, dostane jejich výšky; vrchol mezi nimi je v poměru délek a označený.
2. Konec za posledním bodem je bez výšky, dokud nerozhodnu. Hrana s jedním bodem zůstane podkladem.
3. Trojúhelníky hranu nepřekročí a vrstevnice se na ní zlomí.
4. Zídka 0,8 m: terén má na obou stranách čáry svou výšku a vrstevnice u ní nejsou slité do svahu.
5. Výkres se skutečným Z a s výškou v atributu dá tentýž terén jako výkres s textem.
6. Zkřížené hrany program rozdělí a ohlásí kde. Zrcadlený výkres pozná a srovná. DWG odmítne s radou uložit jako DXF.

### T3 Upravený terén
Formát dat: seznam úprav `grading` (+1).
1. Na rovině dá plošina 10 × 10 m o 1 m výš se svahem 1 : 2 násyp 144,2 m³ (100 + 40 + 4,2; oblé rohy).
2. Změna výšky plošiny přepočítá vrstevnice, řez, kóty UT i objem najednou a vrátí se jedním Zpět.
3. Tažení rohu je plynulé i se 40 000 body, 30 snímků za sekundu.
4. Svah za hranicí pozemku je červený a v kontrole.
5. Řez ukáže rostlý čárkovaně a upravený plně, v místě bez změny jen jednu čáru.
6. Vypnu úpravu: je vidět jen rostlý terén. Stav „stávající“ ukáže totéž.
7. Myší i příkazem vyjde stejný terén.

### T4 zrušena, nahradily ji S1 a S2 (schváleno 23. 12. 2026)
Situaci řeší `navrh-situace.md` kap. 8. Body T4 1, 2, 4, 5 a 6 (sever nahoře, čísla parcel, měřítko v PDF, uvedení
zdroje, tisk bez internetu) jsou v **S1**, bod 3 (odstup od hranice jako kóta) v **S2**. Na plošiny (T3) čeká jen
upravený terén v C.3: S2 ukáže rostlý a upravený doplní T3.

### V1 až V4 Výkopy, výkresy výkopů, násypy a bilance, výkopy ze základů
Akceptační listy jsou v `navrh-teren-zemni-prace.md` kap. 6. Výkop ručně a z obrysu domu funguje bez základů, výkop
odvozený ze základů přijde až po nich.

**Odhad velikosti:** T1a, T1b, T1c a T2 jsou střední, T3 velká, S1 a S2 (místo T4) velké. Celé je to „velká věc“ podle
pracovního postupu, každá etapa se schvaluje zvlášť.

## 7. Příkazy a dotazy pro AI

Stahování není příkaz: provede ho program nebo nástroj AI a příkaz
dostane hotová data, stejně jako dnes u DXF. Síť se volá jen přes `Platform` (základ 13).

| Příkaz | Co dělá | Etapa |
| --- | --- | --- |
| `terrain.create`, `terrain.update`, `terrain.delete` | terén ze zdrojů, meze a přechod | T1a |
| `terrain.addSource`, `terrain.replaceSource`, `terrain.removeSource` | mřížka, body, ruční body | T1a |
| `terrain.setPointHeight`, `terrain.excludePoints`, `terrain.setSurveyBoundary` | oprava výšky, vyřazené body, hranice | T1c |
| `terrain.shiftSource` | posun výšek celého souboru | T1c |
| `terrain.addBreakline`, `terrain.setBreaklineHeights` | hrany, zídky a jejich výšky | T2 |
| `terrain.addGrading`, `updateGrading`, `removeGrading`, `orderGrading` | plošina, čára, zídka | T3 |
| `situace.*`, `site.setParcels`, `site.setParcelRole`, `site.addBackdrop`… | parcely, pozemky, podklady: `navrh-situace.md` kap. 7 | S1, S2 |
| `earthwork.*` | výkopy, viz zemní práce kap. 7 | V1–V4 |

Dotazy: `terrain.heightAt` (výška rostlého i upraveného v bodě), `terrain.summary` (zdroje, rozsah, sklon, rozdíly),
`terrain.profile` (řez po čáře), `terrain.volumes`, `terrain.surveyIssues` (co čeká na rozhodnutí), `site.parcels`.
Nástroje AI: `terrain_fetchCuzk` a `terrain_importFile`; první řekne, co se odešle, a adresu bere jen ze zadání
uživatele. Kontrola modelu ohlásí dům nad terénem, dveře pod terénem, svah za hranicí a neshodu ruční kóty.

## 8. Vrstvy, vzhled a styly

- Vrstva **Terén** (rostlý, upravený, vrstevnice, hrany) a **Zemní práce** (výkopy, násypy) už existují.
- Výchozí vzhled: vrstevnice hnědě perem 0,13, každá pátá 0,35; svah čárkami šedě; hranice pozemku červeně. Pera jen
  čísly 1 až 7, barvy ze stylu.
- Styl **Studie** kreslí terén světle a bez kót, **Projekt** podle kap. 3.8, nový styl **Situace** podle kap. 3.10.
- Ve 3D má terén klidnou zelenošedou, volitelně snímek, nebo barvy výkop (oranžová) a násyp (modrá). České barvy pro
  výkop a násyp jsem nedoložil **[N]**, oranžová s modrou jde rozlišit i při barvosleposti.

## 9. Rozhodl Code (k potvrzení)

1. Terén patří pozemku, ne podlaží. Nový objekt `site` v projektu.
2. Upravený terén se neukládá, vzniká z rostlého a z úprav.
3. Výchozí okolí 200 × 200 m po 2 m, strop 40 000 bodů.
4. Data ČÚZK se ukládají do projektu a obnovují jen na tlačítko.
5. Našeptávač adres není, hledá se až na Enter (kvůli soukromí).
6. Uvnitř zaměření platí jen geodet, přechod do okolí 10 m.
7. „Místo pro dům“ je automatické a nepočítá se do výkopů, „stavební jáma“ je zvláštní prvek.
8. Rostlý čárkovaně, upravený silně plně, šrafa 5 mm. Zkratky RT a UT zůstávají, jdou přepsat.
9. Parcely se kreslí jako čáry z RÚIAN, kresba pro C.2 je z DXF katastrální mapy, její obrázek je jen náhrada.
10. Vrstevnice po 0,5 m do měřítka 1 : 200, jinak po 1 m.
11. DWG a mračno bodů zatím ne. Digitální technická mapa kraje ano, jako obrázek v etapě S3 (`navrh-situace.md`).
12. Pořadí etap: seznam bodů i DXF hned v první etapě se zaměřením, hrany z DXF v další, situace před výkopy.
13. Bod s výškou se spojuje podle opakovaného posunu textu. Co není jisté, čeká na uživatele a do terénu nevstoupí.
14. Hrana dostane výšku jen z bodů, které na ní leží. Za poslední bod se neprotahuje sama. Rozhodnutí o zemních
    pracích: jejich část, kap. 8.

## 10. Co zůstalo nedoložené

- Typ čáry rostlého a upraveného terénu podle ČSN 01 3420 (norma je placená, její text jsem neviděl).
- Zda smí být C.3 i 1 : 500 (předpis říká „maximálně 1 : 200“) a zda úřad přijme C.2 s parcelami z RÚIAN.
- Jak přesně vypadají hladiny, značky a posun textu ve skutečných DXF; párování je zkoušené jen na vymyšlených datech.
- Jak geodeti ve 2D výkresu značí horní a dolní výšku zídky a jaké přípony mají výstupy programů Groma, Kokeš, Geus.

## 11. Jediná otázka

**Máš jeden skutečný DXF od geodeta, na kterém párování vyzkouším, než se začne programovat?**
Doporučuji ano: na vymyšlených datech to funguje, ale skutečné soubory mívají zvláštnosti, které si vymyslet neumím.
Soubor by zůstal jen v tvém počítači, do veřejného repa nepůjde. Bez něj začneme také, jen T1c nejspíš dostane jedno kolo
oprav navíc.
