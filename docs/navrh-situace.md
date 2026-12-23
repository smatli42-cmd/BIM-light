# BIM-light – Situace s mapovými podklady: průzkum a návrh

**Stav: návrh ke schválení (2026-12-23).** Jen průzkum, specifikace a maketa, žádný kód programu. Maketa:
[artifact](https://claude.ai/artifact/CCbiWc9amwR3ceX7zfcaZ2), popis obrazovek v kap. 10. Navazuje na
`navrh-teren.md` (kap. 3.10 a etapa T4) a na základ 17 (poloha v S-JTSK, výšky v Bpv).

**Značky:** **[Z]** ověřeno zkouškou 23. 12. 2026 (dotaz na službu nebo stažený soubor), **[P]** přečteno v předpisu,
v podmínkách nebo ve skutečném výkresu, **[D]** domněnka nebo druhotný zdroj, čeká na potvrzení.

## 0. Shrnutí

**Zadání:** přidat do situace satelitní snímky, katastrální mapu s čísly pozemků a další data, která se dají
jednoduše stáhnout.

- **Letecký snímek jde.** Zdarma od ČÚZK (státní zeměměřický úřad), 12,5 cm na bod, smí se tisknout i ukládat.
  Google a Mapy.com program stahovat nebude, jejich podmínky to nedovolují nebo to výslovně nepovolují.
- **Katastr s čísly jde, a to líp než obrázkem.** Hranice, čísla, výměry a druhy pozemků přijdou jako data. Čísla proto
  budou čitelná v každém měřítku, půjdou posunout a program z nich udělá tabulku pozemků.
- **Navíc jde stáhnout:** inženýrské sítě (jen jako obrázek a jen orientačně), polohopis, topografická mapa, přehled
  ochran a omezení v místě a výšky okolních domů pro 3D.
- **Jednoduše nejde:** sítě jako čáry (jen na žádost), územní plán, jména vlastníků.

| Podklad | Kdy | Proč |
| --- | --- | --- |
| Parcely a čísla z RÚIAN | **hned** (S1) | základ všeho ostatního, čísla sis přál |
| Letecký snímek ČÚZK | **hned** (S1) | přál sis ho, volná licence, jeden dotaz |
| Katastrální mapa se značkami (DXF) | **hned** (S2) | úplná kresba pro výkres C.2 v ostrých čarách |
| Topografická mapa ČÚZK | **hned** (S2) | nejlepší podklad pro širší vztahy C.1 |
| Adresy a názvy ulic | **hned** (S2) | popisky ulic do C.1 až C.3, stejná služba jako parcely |
| Inženýrské sítě z technické mapy | **později** (S3) | užitečné, ale jen obrázek a jen orientační |
| Polohopis z technické mapy | **později** (S3) | ploty, zdi, obrubníky; jde ze stejné služby jako sítě |
| Ochrany a omezení (památky, záplavy, příroda, radon) | **později** (S4) | na začátku projektu ušetří hledání na pěti webech |
| Okolní domy s výškou do 3D | **později** (S5) | hmota okolí pro zákres a stín, dopočítá se z dat ČÚZK |
| Obrázek katastrální mapy | **později**, jen jako náhrada | potřeba jen u 72 území bez digitální mapy |
| BPEJ (třída zemědělské půdy) | **později** (S4) | jen řádek v omezeních, na výkrese se nekreslí |
| Geologická mapa 1 : 50 000 | **ne** | pro jeden dům příliš hrubá, základy určí průzkum; radon a vrty jsou v S4 |
| Územní plán | **ne** (jen odkaz) | veřejnou službu s podmínkami jsem nenašel |
| Sítě jako čáry | **ne** (jen vložení DXF) | vydávají se jen na žádost po registraci |
| Google, Mapy.com | **ne** | podmínky, kap. 2.2 |
| Jména vlastníků | **ne** | osobní údaje; doplníš je ručně |

**Etapy:** S1 situace s parcelami a snímkem · S2 výkresy C.1 až C.3 a tabulka pozemků · S3 sítě a polohopis ·
S4 omezení v místě · S5 okolní domy. Nahrazují dosavadní etapu T4.

## 1. Co má na situačních výkresech být

### 1.1 Předpis

Platí vyhláška 131/2024 Sb. Ověřeno, že ji zákon 215/2026 Sb. k 1. 1. 2027 ruší **[P]**. Podle odborného webu se má
používat dál do vydání nařízení vlády, nejdéle do 31. 12. 2027 **[D]**. Proto jsou C.1 až C.3 v programu **předvolby,
které jdou upravit**, ne pevný předpis v kódu.

| Výkres | Podklad | Měřítko | Obsah podle přílohy 1 **[P]** |
| --- | --- | --- | --- |
| C.1 Širší vztahy | neurčen | neurčeno | stavba, napojení na dopravu a sítě, hranice pozemků |
| C.2 Katastrální situace | „na podkladu katastrální mapy“ | neurčeno | pozemky a stavba, vazby a vlivy na okolí |
| C.3 Koordinační situace | neurčen | „maximálně 1 : 200“ | viz níže |

C.3 chce hodně: stávající stavby a infrastrukturu, hranice a čísla parcel, hranici řešeného území, výškopis a polohopis,
±0,00 a výšky upraveného terénu, výšku stavby, navržené stavby a sítě s napojením, komunikace a zpevněné plochy,
vegetaci, okótované odstupy, zábory a staveniště s vjezdem, požárně nebezpečný prostor, příjezd a vodu pro hasiče.
Ochranná pásma mohou mít vlastní výkres C.4. Severku ani tabulku pozemků předpis na výkrese nežádá.

### 1.2 Skutečné výkresy

Prohlédnuto pět veřejných dokumentací **[P]**:

- [C.2 Praha 20](https://www.pocernice.cz/app/uploads/2023/12/C.2.-Katastralni-situacni-vykres.pdf), 1 : 1000, A3:
  čísla dotčených pozemků v červeném oválu, sousední fialově.
- [C.2 mateřská škola Olomouc](https://mszeyerovaol.cz/wp-content/uploads/2019/04/C2-Katastr%C3%A1ln%C3%AD-situa%C4%8Dn%C3%AD-v%C3%BDkres.pdf),
  1 : 1000: stavba růžovou plochou, legenda, severka.
- [C.1 Brno](https://zakazky.krajbezkorupce.cz/document_audit_367593/c-1-situacni-vykres-sirsich-vztahu-pdf),
  1 : 500 na katastru.
- [C.3 Mikulov](https://www.mikulov.cz/data/content_files/426/c3-koordinacni-situace.pdf): letecký snímek pod kresbou;
  elektřina karmínová, sdělovací purpurová, voda modrá, kanalizace hnědá, plyn zelený.
- C.3 chodníky v Zichovci, 1 : 200: sítě černě se značkami, katastr tyrkysově.

**Co z toho plyne.** C.2 se kreslí nejčastěji 1 : 1000 na A3. Barvy sítí se v praxi liší, budou proto nastavitelné.
Tabulka pozemků nebyla na žádném z nich, bývá v textové části; program ji umí jako výkaz, který na výkres vložíš,
když chceš. Severku a legendu dává program vždy, praxe je čeká.

## 2. Letecký snímek

### 2.1 Ortofoto ČÚZK

- Služba `ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO/MapServer`, bez přihlášení, volat ji může i webová stránka
  (CORS, tedy povolení prohlížeči číst cizí server) **[Z]**.
- 12,5 cm na bod, nejvýš 4096 bodů na jeden dotaz **[Z]**. Nové snímkování jednou za dva roky, chyba polohy
  asi 0,2 m **[P]**.
- Licence **CC BY 4.0**: smí se ukládat, upravovat i tisknout, když se uvede „ČÚZK, rok“, odkaz na podmínky a že je
  obrázek upravený **[P]**.

| Měřítko výkresu | Velikost bodu na papíře | Jak to vypadá |
| --- | --- | --- |
| 1 : 200 | 0,63 mm (40 bodů na palec) | znatelně neostré, jen jako slabý podklad |
| 1 : 500 | 0,25 mm (100 bodů na palec) | použitelné |
| 1 : 1000 a menší | 0,13 mm (200 bodů na palec) | ostré |

Naměřené velikosti **[Z]**: 140 × 140 m po 12,5 cm 242 kB, 300 × 300 m po 25 cm 395 kB, 1 × 1 km po 62 cm 936 kB.

### 2.2 Proč ne Google a Mapy.com

- **Google** zakazuje hromadné stahování a kopírování obsahu
  ([podmínky](https://www.google.com/intl/cs/help/terms_maps/)) a jeho placená služba zakazuje ukládání mimo ni
  ([podmínky](https://cloud.google.com/maps-platform/terms)) **[P]**. Snímek uložený v projektu by to porušoval.
- **Mapy.com** o své službě píší, že není určená pro přípravu tiskových materiálů
  ([popis](https://developer.mapy.com/further-uses-of-mapycz/printed-products/)) **[P]**. Přesné znění licence se mi
  nepodařilo zobrazit **[D]**.
- Vlastní obrázek (třeba snímek z dronu) vložíš jako dnes obrázkový podklad. Za práva k němu odpovídáš ty.

## 3. Katastr s čísly parcel

### 3.1 Tři možné zdroje

| | RÚIAN, dotaz na výřez | DXF celého území | Obrázek katastrální mapy |
| --- | --- | --- | --- |
| Co to je | parcely jako tvary s údaji | kresba celé mapy v čarách | hotový obrázek |
| Čísla parcel | ano, jako údaj | ano, jako text s polohou | ano, namalovaná |
| Čitelnost čísel | vždy, velikost určí program | vždy | velikost pevná v terénu: 8,5 mm při 1 : 200, v malém měřítku nečitelná |
| Posun čísla, výběr parcely | ano | číslo ano, výběr ne | ne |
| Výměra a druh pozemku | ano | značkou v kresbě | jen značkou |
| Značky druhů, vnitřní kresba | ne | ano | ano |
| Velikost | desítky kB | medián 164 kB, nejvýš 5,9 MB na celé území | stovky kB |
| Kde chybí | 72 ze 13 073 území | tam, kde není digitální mapa, neúplné | nikde, ukáže sken staré mapy |

Vše **[Z]**. Adresy: `ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/MapServer` (vrstva 5 parcely, 3 budovy, 4 ulice,
1 adresy), `services.cuzk.gov.cz/dxf/ku/<kód>.zip`, `services.cuzk.gov.cz/wms/wms.asp`. Všechny jdou bez přihlášení
a z webové stránky. RÚIAN a DXF mají licenci CC BY 4.0 **[P]**.

**Porovnání na Vinohradech [Z]:** RÚIAN má 5 383 parcel a DXF 5 383 různých čísel, žádné nechybí ani nepřebývá.
Místa čísel jsou v obou stejná (střední rozdíl 0 m, nejvýš 15,7 m).

### 3.2 Doporučení

**RÚIAN jsou data, DXF je kresba.** Z RÚIAN jsou parcely, na které jde kliknout: číslo, výměra, druh, tabulka, odstupy.
Z DXF je úplná kresba katastrální mapy pro C.2. Obrázek program nabídne jen tam, kde digitální mapa není.

### 3.3 Na co si dát pozor

- **Stavební parcely „st.“** V části území existují dvě číselné řady a stejné číslo může patřit dvěma pozemkům.
  V Libhošti je takových čísel 136 **[Z]**. Předponu „st.“ nedává žádný ze tří zdrojů,
  pozná se jen podle údaje `druhcislovanikod` (1 = stavební). Program ho musí číst, jinak číslo zapíše špatně.
- **Čeština v DXF je poškozená** (chybí ů, ě, ř). Názvy ulic proto bereme z RÚIAN **[Z]**.
- **Velká parcela má číslo mimo výřez.** V maketě je to park 2281/1. Program číslo přisune do viditelné části.
- **Smí být podkladem C.2?** Vyhláška chce „podklad katastrální mapy“ a úřední kopii nejmenuje **[P]**. DXF je přímo
  katastrální mapa z téhož úřadu, měla by tedy vyhovět **[D]**. Výslovný výklad úřadu jsem nenašel.

## 4. Inženýrské sítě a polohopis

### 4.1 Co technická mapa dává

Digitální technická mapa je krajská mapa sítí, silnic a povrchu; všechny kraje ukazuje jedna státní služba
`dmvs.cuzk.gov.cz/api/wms/`.

- Bez přihlášení a z webové stránky dá **obrázek** po druzích: elektřina, sdělovací vedení, plyn, vodovod, kanalizace,
  teplo; zvlášť polohopis (ploty, zdi, obrubníky, stromy) **[Z]**.
- Klik na síť vrátí druh, správce a způsob pořízení. Skutečná odpověď z Italské ulice: „Trasa stokové sítě, Pražská
  vodohospodářská společnost a.s., přibližným zákresem, neúplná data“ **[Z]**.
- **Čáry nedá.** Vydávají se na žádost po registraci, nejvýš 200 ha, pro projektovou činnost
  ([postup](https://cuzk.gov.cz/DMVS/Poskytovani-dat.aspx)) **[P]**. Soubor pak vložíš jako DXF.
- Je pomalá: 0,5 až 18 s na jeden výřez **[Z]**. Přípojky jsou v místě makety prázdné **[Z]**.
- Vrstva sdělovacích vedení obsahuje i **rádiové spoje ve vzduchu**: rovné čáry přes celé území **[Z]**.
- Licence služby není uvedená **[D]**. Praha má svoje data pod CC BY 4.0 **[P]**.

### 4.2 Sítě jsou jen orientační

**Nenahrazují vyjádření správců sítí ani vytyčení v terénu.** Program to řekne na třech místech: v okně Přidat
podklady, trvale v pohledu, dokud jsou sítě vidět, a větou na výkrese, kterou nejde smazat. Do odstupů, kót ani kontrol
se obrázek sítí nepočítá.

### 4.3 Ochranná pásma

Pásmo kreslí program jen kolem **vedení, které nakreslíš ty** (přípojky a přeložky), protože jen u něj zná polohu.

| Vedení | Na každou stranu | |
| --- | --- | --- |
| Vodovod, kanalizace do DN 500 / nad | 1,5 m / 2,5 m, u hlubokých o 1 m víc | **[P]** zák. 274/2001 § 23 |
| Elektřina v zemi do 110 kV | 1 m | **[D]** |
| Elektřina nadzemní, holé vodiče, 1–35 / 35–110 kV | 7 m / 12 m | **[D]** |
| Plyn do 4 bar v obci / mimo ni | 1 m / 2 m | **[D]** |
| Teplo, sdělovací | 2,5 m, 0,5 m | **[D]** |

Hodnoty **[D]** jsou z přepisu energetického zákona, před kódem S3 je ověřím v úplném znění. Budou to data, ne kód.

## 5. Další data

Všechny služby v tabulce fungují bez přihlášení a z webové stránky **[Z]**. „Místo makety“ je skutečná odpověď.

| Data | Kdo a kde | Licence | Místo makety | Jak spolehlivé |
| --- | --- | --- | --- | --- |
| Památkové zóny, ochranná pásma, památky | NPÚ, `geoportal.npu.cz` | nepotvrzena **[D]** | zóna Vinohrady, Žižkov, Vršovice; pásmo PPR; 3 památky do 150 m | dobré, závazné je rozhodnutí |
| Archeologie (ÚAN) | NPÚ | nepotvrzena **[D]** | ÚAN II | orientační |
| Záplavy Q5, Q20, Q100, aktivní zóna | VÚV, `ags.vuv.cz` | CC BY 4.0 | mimo (Kampa pro kontrolu: v Q100) | nezávazné, podle správce |
| Vodní zdroje | VÚV | CC BY 4.0 | mimo | nezávazné |
| Chráněná území | AOPK, `gis.nature.cz` | CC BY 4.0 | mimo | dobré |
| Radon, sesuvy, poddolování, vrty | ČGS, `mapy.geology.cz` | CC BY 4.0 | střední; mimo; 69 vrtů do 300 m | radon je z mapy 1 : 50 000, pozemek se musí změřit |
| BPEJ, památné stromy | ČÚZK, RÚIAN | CC BY 4.0 | 22651; Dub uherský | dobré |
| Topografická mapa | ČÚZK, `ZTM` | CC BY 4.0 | podklad C.1 v maketě | dobré |
| Výškopis | ČÚZK, DMR 5G | CC BY 4.0 | řeší terén, T1a | chyba 0,2 až 0,3 m |

**Okolní domy pro 3D.** Výška = model povrchu se střechami minus holý terén, obojí ČÚZK, uvnitř obrysu domu z RÚIAN.
Zkouška dala rozumné hodnoty: čp. 438 10,6 m, čp. 467 8,7 m, čp. 2561 až 2565 14,7 m **[Z]**. Proti skutečnosti je
nikdo neměřil **[D]**. Údaj o počtu podlaží v RÚIAN spolehlivý není.

**Územní plán.** Národní geoportál územního plánování službu slibuje, adresu ani podmínky jsem nenašel **[D]**.
Program dá jen odkaz.

**Služba, která odmítla.** Dotaz na výšky v jednotlivých bodech (`getSamples`) server ČÚZK zakazuje (403). Program ho
nebude používat; výřez výšek (`exportImage`), který používá T1a, funguje **[Z]**.

## 6. Návrh: jak se to bude chovat

### 6.1 Přidat podklady

1. V pohledu Situace, info box *Podklady* › **Přidat**. Místo se vezme z polohy projektu; když chybí, okno se zeptá na
   adresu nebo parcelu stejně jako u terénu.
2. **Pro který výkres:** C.1, C.2 nebo C.3. Tím se zvolí výřez i jemnost. Rámeček na mapě jde táhnout a zvětšit.
3. Zaškrtneš, co chceš. Vpravo je hned vidět, kolik přibude v souboru, zda tu je digitální katastrální mapa a jak
   ostrý snímek bude.
4. **Stáhnout.** Podklady přibývají po jednom. Co nejde stáhnout, dostane „Zkusit znovu“ a ostatní to nezdrží.

Dokud nestiskneš Stáhnout, neodejde nic. Mapa v okně je snímek stažený s terénem (T1a); když ho projekt nemá, je
v okně prázdné místo s tlačítkem „Ukázat mapu“. Odesílá se jen poloha výřezu, nikdy název projektu ani jméno.

### 6.2 Jeden seznam podkladů

Jeden seznam platí pro všechno: parcely, snímek, sítě i obrázek, který vložíš sám. U každého podkladu: zapnout, síla
v procentech, pořadí tažením, datum a zdroj. Zapnutí, síla a pořadí patří **pohledu**, stažená data **projektu**. Stejný
snímek proto může být v C.1 vidět a v C.2 vypnutý a uložený je jen jednou.

Výchozí pořadí odspodu: snímek nebo topografická mapa, polohopis, plochy parcel, vrstevnice, sítě, hranice, stavba,
čísla. Kresba stavby je vždy nad podklady.

### 6.3 Aktualizace

Program sám nic nestahuje. **Zkontrolovat** porovná uložená data s dnešními a ukáže rozdíl („2281/1 rozdělená, nová
2281/99“). Nahradí je až tvoje tlačítko, jedním krokem Zpět. Posunutá čísla a označení pozemků zůstanou; když parcela
zanikla, program to řekne a označení nezahodí mlčky.

### 6.4 Uložení a práce bez internetu

Všechno je v souboru projektu. Tisk, PDF i práce fungují bez internetu, jen klik na síť (správce) internet potřebuje.

| Výkres | Výřez na papíře | Bod snímku | Přibude asi |
| --- | --- | --- | --- |
| C.1, 1 : 2000, A3 | 780 × 554 m | 50 cm | 1,4 MB |
| C.2, 1 : 500, A3 | 195 × 138 m | 12,5 cm | 0,6 MB |
| C.3, 1 : 200, A2 | 113 × 80 m | 12,5 cm | 0,4 MB |

Velikosti jsou odhad z naměřených souborů. Obrázky leží v souboru zvlášť jako u terénu, takže je Zpět nekopíruje.
Z DXF katastru se uloží jen výřez, celé území ne. Nad 10 MB podkladů program upozorní.

### 6.5 Čísla parcel

- **Velikost v milimetrech na papíře** (výchozí 2 mm, řešený pozemek 2,5 mm tučně), ve všech měřítkách stejná.
- **Místo** z katastru. Když je mimo výřez, program ho přisune do viditelné části parcely. Čísla, která se kryjí, na
  obrazovce vynechá to menší parcely; na výkrese ohlásí, kolik jich chybí.
- **Posun rukou:** chytíš číslo a táhneš; od původního místa zůstane tenká odkazová čára, když je dál než parcela.
  „Původní“ ho vrátí. Posun patří pohledu, C.2 a C.3 ho mohou mít jiný.
- Na snímku a na sítích má číslo světlý podklad.

### 6.6 Řešené, dotčené a sousední pozemky

Klikneš na parcelu a zvolíš vztah: **řešený** (stavba na něm stojí), **dotčený** (přípojka, sjezd, zábor),
**sousední** (společná hranice), nic. Sousední program navrhne sám podle hranic, dotčené podle toho, kam sahá nakreslené
vedení nebo zpevněná plocha; návrh potvrdíš. Barvy jsou ve stylu.

**Tabulka pozemků** je výkaz jako každý jiný (základ 8): vztah, katastrální území, číslo, výměra, druh, využití, čím je
dotčený, vlastník. **Jména vlastníků program nestahuje.** Sloupec vlastníka je vypnutý a vyplníš ho ručně; tlačítko
otevře parcelu v nahlížení do katastru.

### 6.7 Výkresy C.1, C.2 a C.3

Předvolba pohledu Situace nastaví měřítko, podklady, pořadí, čísla a legendu. Potom ji jde změnit jako každý styl.

| | C.1 | C.2 | C.3 |
| --- | --- | --- | --- |
| Měřítko, list | 1 : 2000, A3 | 1 : 500, A3 | 1 : 200, A2 |
| Podklad | topografická mapa | katastrální mapa z DXF | parcely, polohopis, vrstevnice |
| Navíc | snímek na přepnutí | barvy pozemků, čísla | sítě, přípojky s pásmem, odstupy, ±0,000 |
| Stavba | plná plocha | plocha s číslem objektu | obrys, ±0,000, zpevněné plochy |

- **Legenda** se skládá z toho, co je v pohledu vidět.
- **Uvedení zdroje** se skládá samo a nejde smazat, dokud je podklad vidět („Podklad: ČÚZK, 2026, CC BY 4.0,
  upraveno“).
- Sever je nahoře. Kdo chce, otočí pohled podle domu; severka se otočí s ním.
- Nad doporučené měřítko (C.3 menší než 1 : 200) program jen upozorní, nezakáže ho.
- Z obsahu C.3 zůstává ruční kresbou: zábory, staveniště, požárně nebezpečný prostor, vegetace, plocha pro hasiče.

### 6.8 Ochrany a omezení v místě

Seznam odpovědí **ano / ne / nezjištěno** s názvem, zdrojem a datem. Když služba neodpoví, stojí tam „nezjištěno“, nikdy
„ne“. Je to přehled na začátek projektu, závazné je vyjádření úřadu. Jde vložit do výkresu jako výkaz.

## 7. Jak to sedí se základy

| Základ | Jak |
| --- | --- |
| 1–3, 17 | podklady patří pozemku (`IfcSite`) a leží v S-JTSK; posun stavby jimi nehne |
| 4 | odstupy, legenda, sousední pozemky a pásma se dopočítají, neukládají se |
| 6, 15 | každá změna je příkaz; stažení je nástroj, příkaz dostane hotová data |
| 8, 18 | tabulka pozemků, omezení i legenda jsou výkazy stejným mechanismem |
| 9, 13 | síť jen přes `Platform.download` a pevný seznam adres z T1a; jádro nestahuje |
| 11, 30, 32 | barvy a tloušťky parcel, sítí a pásem jsou data ve stylu a čísla per |
| 20 | posun čísla používá společnou službu interakce |
| 26–27, 31 | C.1 až C.3 jsou předvolby pohledu v přenositelném JSON |

**Datový model** rozšiřuje `site` z T1a:

```text
site.parcels[]:   + druhCislovani, druh, vyuziti, vztah?: 'reseny' | 'dotceny' | 'sousedni', cim?, vlastnik?   // S1, S2
site.images[]:    + druh: 'orto' | 'ztm' | 'kn' | 'sit' | 'polohopis' | 'vlastni', vrstva?, zdroj              // S1, S3
site.cadastre?:   { ku, stazeno, stavDat, cary[], znacky[], texty[] }                                          // S2
site.utilities[]: { id, globalId, druh, body[], dn?, hloubka?, pasmo }  → IfcPipeSegment, IfcCableSegment      // S3
site.limits?:     { zjisteno, radky[]: { druh, stav: 'ano' | 'ne' | 'nezjisteno', nazev, zdroj } }             // S4
site.neighbours[]: { id, globalId, cp, ring, vyska, zdroj }              → IfcBuilding bez vnitřku              // S5
view.situace:     { predvolba, podklady[]: { id, zapnuto, sila }, cisla: { [parcela]: posun } }                // S1
```

**Příkazy:** `site.setParcels`, `site.setParcelRole`, `site.addBackdrop`, `site.replaceBackdrop`, `site.removeBackdrop`
(S1); `situace.setBackdrops`, `situace.moveNumber`, `situace.applyPreset` (S1, S2); `site.addUtility`,
`site.updateUtility`, `site.deleteUtility` (S3); `site.setLimits` (S4); `site.setNeighbours` (S5).
**Dotazy:** `site.parcels`, `site.setbacks` (odstupy), `site.sources` (zdroje a stáří), `site.limits`.
**Nástroj AI:** `site_fetchBackdrops` řekne, kam se dotaz pošle, a výřez bere jen z polohy projektu nebo ze zadání.

## 8. Etapy

Každá za přepínačem `?flags=situace`, s ukázkovou scénou a nápovědou. Změna formátu dat jde přes náhled, pokaždé +1.
**Všechny etapy S1 až S5 formát dat mění.**

### S1 Situace s parcelami, čísly a snímkem – formát +1, potřebuje T1a
1. Založím pohled Situace: sever je nahoře, dům je otočený podle natočení projektu.
2. Přidám parcely a snímek. Čísla sedí s nahlížením do katastru; v Libhošti má stavební parcela předponu „st.“
3. Číslo posunu, projekt zavřu a otevřu: je na novém místě. „Původní“ ho vrátí.
4. Číslo má při 1 : 200 i 1 : 1000 na papíře 2 mm.
5. Snímek zeslabím na 60 % a dám pod parcely; jiný pohled Situace se nezmění.
6. Odpojím internet a vytisknu PDF: snímek je na svém místě a uvedení zdroje nejde smazat.
7. Snímek nepřijde, parcely ano: parcely zůstanou, u snímku je „Zkusit znovu“.
8. Označím parcelu jako řešenou: hranice zčervená a sousední se nabídnou samy.
9. Před stiskem Stáhnout nebo „Ukázat mapu“ neodejde žádný dotaz (hlídá test).

### S2 Výkresy C.1 až C.3 a tabulka pozemků – formát +1, potřebuje S1
1. Předvolba C.2 dá 1 : 500, katastrální mapu v ostrých čarách se značkami, barvy pozemků a legendu.
2. Předvolba C.1 dá topografickou mapu 1 : 2000, předvolba C.3 parcely a vrstevnice 1 : 200.
3. Posunu dům o 0,5 m: kóta odstupu od hranice se přepíše.
4. Tabulka pozemků má výměru a druh z katastru, ve sloupci vlastník není nic, dokud ho nenapíšu.
5. Vypnu vrstevnice: zmizí i z legendy.
6. V území bez digitální mapy program řekne proč a nabídne obrázek mapy.

### S3 Sítě a polohopis – formát +1, potřebuje S1
1. Přidám sítě: každý druh jde vypnout zvlášť a upozornění „orientační“ je vidět stále.
2. Na výkrese se sítěmi je věta o vyjádření správců a nejde smazat.
3. Klik na síť ukáže správce a způsob pořízení; bez internetu řekne, že to teď nejde.
4. Nakreslím vodovodní přípojku: má délku, pásmo 1,5 m na každou stranu a parcela ulice se nabídne jako dotčená.
5. Služba do 20 s neodpoví: zůstane uložený obrázek s datem.

### S4 Ochrany a omezení v místě – formát +1, potřebuje jen polohu projektu
1. Pro Riegrovy sady vyjde památková zóna ano, Q100 ne; pro Kampu Q100 ano.
2. Jedna služba neodpoví: její řádek je „nezjištěno“, ostatní jsou vyplněné.
3. Seznam vložím na výkres i se zdroji a datem.

### S5 Okolní domy ve 3D – formát +1, potřebuje T1a a S1
1. Ve 3D stojí okolní domy jako jednoduché hmoty na terénu, s údajem „výška orientační“.
2. Výšku domu přepíšu ručně; aktualizace ji nepřepíše.
3. Okolní domy nejsou ve výkazech ani v půdorysu 1.NP.

**Velikost:** S1 a S2 velké, S3 střední, S4 malá, S5 střední. Celé je to „velká věc“, každá etapa se schvaluje zvlášť.

### Navržená změna v `navrh-teren.md` (soubor jsem neupravil)

- **T4 zrušit** a nahradit odkazem na S1 a S2. Akceptační body T4 1 a 2 jsou v S1, bod 3 v S2, body 4 až 6 v S1.
- **Pořadí:** T4 bylo až po plošinách (T3), protože C.3 musí ukázat upravený terén. Po rozdělení na T3 čeká jen
  tahle jedna část: C.3 v S2 ukáže rostlý terén a upravený doplní T3, až bude.
- Kap. 3.10: větu o C.2 **[N]** nahradit odkazem na kap. 3 tohoto návrhu.
- Kap. 7: řádek s `site.setParcels`, `setBoundary`, `setImage` nahradit příkazy z kap. 7 zde.
- Kap. 9 bod 9 upřesnit: parcely z RÚIAN, kresba pro C.2 z DXF, obrázek jen náhrada. Bod 11: technická mapa ano,
  v etapě S3 jako obrázek.

## 9. Rozhodl Code (k potvrzení)

1. Snímek jen z ČÚZK, Google a Mapy.com ne.
2. Parcely z RÚIAN, kresba C.2 z DXF, obrázek katastrální mapy jen jako náhrada.
3. Sítě jen jako obrázek s trvalým upozorněním; nepočítá se s nimi v kótách ani kontrolách.
4. Ochranná pásma jen u vedení nakresleného v programu.
5. Jména vlastníků se nestahují.
6. Výchozí měřítka: C.1 1 : 2000, C.2 1 : 500, C.3 1 : 200. C.2 je v praxi častěji 1 : 1000, u domu na malém
   pozemku je 1 : 500 čitelnější; jde přepnout.
7. Číslo parcely 2 mm, řešený pozemek 2,5 mm.
8. Data patří projektu, zapnutí, síla a pořadí pohledu.
9. Nic se neaktualizuje samo.
10. Barvy sítí: elektřina červená, sdělovací purpurová, voda modrá, kanalizace hnědá, plyn zelený. Nastavitelné.

## 10. Maketa

[Artifact](https://claude.ai/artifact/CCbiWc9amwR3ceX7zfcaZ2), 10 obrazovek 1366 × 768 px, soukromý. „Živě“ = přepínače
fungují v režimu Prototyp.

| Soubor | Co ukazuje | Živě |
| --- | --- | --- |
| `Main` | Přidat podklady: výkres, výběr, výřez na mapě, velikost, upozornění | C.1 / C.2 / C.3; snímek, mapa, parcely |
| `PK2` | Zkontrolovat změny, jedna služba neodpověděla (tmavý motiv) | – |
| `SA1` | situace s katastrem, seznam podkladů, posunuté číslo 4117 | místo čísla, všechny podklady |
| `SA2` | totéž s leteckým snímkem | síla 30 / 60 / 100 % |
| `SI1` | sítě, přípojky s ochranným pásmem, údaj o stoce, upozornění | druhy sítí, pásma |
| `TP1` | tabulka pozemků a barvy v mapě | – |
| `OM1` | ochrany a omezení v místě | – |
| `C1`, `C2`, `C3` | výkresy na listu s legendou a razítkem | podklady a legenda |

**Skutečné:** snímek, topografická mapa, katastrální mapa, čísla a výměry, vrstevnice, sítě, polohopis, údaj o stoce
a omezení. Místo: Riegrovy sady a Italská ulice, Praha 2 (zdroje: ČÚZK, 2026, CC BY 4.0, upraveno; digitální technická
mapa; NPÚ, VÚV, AOPK, ČGS). **Vymyšlené:** pozemek 2281/99, dům, přípojky, zpracovatel a výsledky v `PK2`. Dům stojí
u ulice, jinde než v maketě terénu, aby byly vidět přípojky a dotčený pozemek. Velikosti souborů v okně jsou odhad a při
odškrtnutí se v maketě nepřepočítají.

## 11. Co zůstalo nedoložené

- Zda úřad přijme C.2 nad kresbou z DXF bez úřední kopie mapy; výslovný výklad jsem nenašel.
- Co přesně bude platit od 1. 1. 2027 místo vyhlášky 131/2024 Sb.
- Značky a barvy sítí podle ČSN 01 3411 (placená norma, její text jsem neviděl).
- Licence služby technické mapy a vrstev NPÚ. Před S3 a S4 se zeptat správců.
- Ochranná pásma označená **[D]** v kap. 4.3.
- Přesnost vypočtené výšky okolních domů proti skutečnosti.
- Celé podmínky Mapy.com a jejich tiskové licence.
- Sítě a DXF jsem zkoušel jen v Praze a v několika obcích, ne ve všech krajích.

## 12. Jediná otázka

**Má S1 (parcely s čísly a letecký snímek) přijít hned po terénu z ČÚZK, tedy před zaměřením od geodeta a před
plošinami?** Doporučuji ano: potřebuje jen to, co už T1a stahuje, a uvidíš ji nejdřív z celé řady.
