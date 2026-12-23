# BIM-light – Maketa: editor typů pro ostatní prvky

**Stav: kroky 1 až 5 z části 6 schválené a zapnuté (krok 5 dne 23. 12. 2026), krok 6 se zatím neprogramuje.** Maketa:
[artifact](https://claude.ai/artifact/F2KAcNCmbGZBmW6h3uEuRf) – plátno se 40 obrázky: přehled druhů, stěna (7),
deska a plochá střecha (4), střecha (5), trám (4), zábradlí (4), schodiště (5), vikýř (3), úpravy povrchů
a povrchy (5), Materiály a Popisky v kostře (2). Jen průzkum a makety, žádný kód programu.

Kostra, barvy, míry a pravidla chování jsou schválené v [maketě oken a dveří](maketa-editor-typu.md)
(oddíly 3, 5, 6, 8) a tady se nemění. Tento dokument určuje **obsah**: pohledy, sekce, obrázkové volby
a pořadí polí. Kde kostra nesedí, je to v oddílu 4.

## 1. Co platí pro všechny druhy

- Vlevo typy s miniaturou, uprostřed jeden náhled, vpravo sekce; otevřená je vždy jedna.
- Najetí na pole přepne pohled a zvýrazní míru nebo díl oranžově, pod náhledem je jedna věta. Najetí na díl
  v kresbě zvýrazní pole.
- Modře typ, šedě okolí. Skutečné barvy jen u povrchů a ve vzorcích materiálů.
- Pole, které zvolená možnost nepoužívá, se neukazuje (tloušťka příruby jen u I, délka kotvení jen z boku).

Společná pole dnešního editoru:

| Dnes | V návrhu |
| --- | --- |
| Hledání, seznam, značka, název | beze změny místa: hledání nad seznamem, značka a název nad náhledem |
| Použití N | počet v seznamu a pruh „N kusů v projektu – změna typu se projeví na všech“ |
| Nový typ, Z knihovny | „Nový ▾“: dlaždice šablon, poslední položka Z knihovny… |
| Duplikovat | tlačítko vedle názvu; „Upravit jen kopii…“ v pruhu |
| Smazat, Náhrada, Vyčistit nepoužité | nabídka ⋯; u použitého typu se nejdřív vybere náhrada, kde to program dnes umí, jinak je Smazat šedé s důvodem |
| Hotovo | odpadá, okno se zavírá křížkem; každá změna je hned příkaz se Zpět |

Obsah nabídek „Nový ▾“ a ⋯ není v této maketě nakreslený; „Nový ▾“ je v maketě oken a dveří.

## 2. Druhy: dnešní pole, místo v návrhu, zvýraznění

Sloupec **Klíč** je míra nebo díl, který se v kresbě zvýrazní; **pohled** je ten, na který se náhled přepne.
„–“ = pole v obrázku není vidět. **Nové** = dnes v rozhraní chybí.

### 2.1 Stěna

Pohledy: Řez `sc` · Celá výška `vy` · Půdorys `pl` · 3D `d3`. Sekce: Skladba · Výškové pásy · Referenční čára ·
Zakončení vrstev · Tepelná technika · Vlastnosti a výpis.

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Skladba (sdílená), „Sdílí N typů“ | Skladba: výběr nahoře, věta o sdílení a „Jen pro S1“ dole | – | řez |
| Vrstvy: vzorek, materiál (i „…“), tloušťka | řádek vrstvy; „…“ je poslední položka výběru materiálu | `l1`–`ln` | řez |
| Funkce vrstvy, ↑ ↓ ×, + vrstva | pod vybranou vrstvou; pořadí i tažením za číslo; Přidat vrstvu pod seznamem | `ln` | řez |
| **Nové:** Rozdělit, Kopie vrstvy | pod vybranou vrstvou | `ln` | řez |
| Prodloužení nahoře / dole | pod vybranou vrstvou | `ext` | celá výška |
| Proměnná vrstva | „Vyrovnává šikmou stěnu“ pod vybranou vrstvou | `ln` | řez |
| Celková tloušťka | „celkem“ pod seznamem | `tot` | řez |
| – (data `bands` mají pásy, dnes jen první) | **nové:** Výškové pásy: skladba a výška pásu, Přidat pás | `b1`, `b2` | celá výška |
| – | **nové, i v datech:** Ustoupení soklu | `bstep` | celá výška |
| Referenční čára (4 polohy) | čtyři dlaždice | `ref` | půdorys |
| – (dnes napevno) | **nové, i v datech:** povrch zahne do otvoru; přes volný konec: žádná / vnější / vnitřní / obě | `wop`, `wend` | půdorys |
| – | **nové:** Tepelná technika: U proti požadované hodnotě, λ a R vrstev, hmotnost; jen ke čtení | – | řez |
| Funkce, Nosná, Vnější, Požární odolnost, Neprůzvučnost | Vlastnosti a výpis | – | – |
| Název skladby, Použít pro stěnu / desku / střechu | Vlastnosti a výpis | – | – |
| Náhled Půdorys / Řez / 3D | záložky nad náhledem | – | – |

**Varianta B** (poslední obrázek v řadě): vrstvy se vybírají a tloušťky přepisují přímo v obrázku, vpravo
zůstanou podrobnosti vybrané vrstvy. Víc na očích, ale do výšky 768 px se vejde nejvýš asi 7 vrstev a skladba
střechy jich mívá víc. **Doporučení: varianta A**, seznam vpravo; je stejný pro stěnu, desku i střechu.

### 2.2 Deska, podlaha a plochá střecha

Pohledy: Řez `sc` · 3D `d3`; plochá střecha navíc Od vpusti k atice `ed`. Sekce: Skladba · Druh desky · Tepelná
technika · Vlastnosti; plochá střecha navíc Spádová vrstva · Okraj a provoz (za Skladbou).

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Skladba, vrstvy shora, přesun, smazání, + vrstva navrch, sdílení | jako stěna, „Vrstvy shora dolů“ | `l1`–`ln`, `tot` | řez |
| Ze vzoru (S1–S6) | „Ze vzoru…“ vedle Přidat vrstvu, jen plochá střecha | – | řez |
| Proměnná vrstva: Stálá / Spádová / Vyrovnávací | „Tloušťka“ u vybrané vrstvy a sekce Spádová vrstva: bez spádu / ve spádu / vyrovnává, nejmenší tloušťka | `slp` | od vpusti k atice |
| Vytažení hydroizolace (≥ 150) | Okraj a provoz | `up` | od vpusti k atice |
| Pochozí | Okraj a provoz | `walk` | od vpusti k atice |
| Funkce (nosná, podlaha, strop podkroví, plochá střecha), Nosná | Druh desky, čtyři dlaždice | – | řez |
| Název skladby, použít pro | Vlastnosti a výpis | – | – |
| Spád, směr, vpusti, kačírek (dnes na kusu) | zůstávají na kusu; v sekci je to jednou větou | – | – |

### 2.3 Střecha

Pohledy: Řez `sc` · Okap `ea` · Štít `st` · 3D `d3`. Sekce: Skladba · Přesah · Podbití · Čelní prkno a žlab ·
Tepelná technika · Vlastnosti.

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Skladba, vrstvy shora, + vrstva navrch, sdílení | jako stěna | `l1`–`ln`, `tot` | řez |
| V přesahu (auto / pokračuje / jen krokve / končí) | „V přesahu pokračuje“ u vybrané vrstvy: auto / ano / jen krokve / ne | `ln` | řez |
| Krokve v přesahu a jejich materiál | Přesah | `raf` | okap |
| Hranice přesahu od líce zdi | Přesah | `off` | okap |
| Šířka krajní krokve | Přesah | `rw` | štít |
| Podbití okapu: zapnuto, směr, materiál, tloušťka | Podbití: bez / s krokvemi / vodorovně, dvě pole | `sof` | okap |
| Podbití štítu: zapnuto, materiál, tloušťka | Podbití, zaškrtnutí a dvě pole | `sofg` | štít |
| – (data mají) | **nové:** čelní prkno: bez / na okapu / okap i štít, materiál, tloušťka, výška | `fas`, `fash` | okap |
| – (data mají) | **nové:** žlab: bez / půlkruhový / hranatý, velikost 100 / 125 / 150, materiál | `gut`, `guts` | okap |
| – | **nové:** tlačítko Nový i u střech | – | – |
| Název skladby, použít pro | Vlastnosti a výpis | – | – |

Délku přesahu má dál každá hrana střechy svou. V náhledu Okap je kóta 600 jen vzorová.

### 2.4 Trám

Pohledy: Průřez `pr` · Z boku `zb` · V krovu `kr` · 3D `d3`. Obrázky zakončení a prvků krovu jsou z hotového
[panelu trámů](maketa-panel-tramu.md).

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Tvar (obdélník, jekl, I, U, L) | Průřez, pět dlaždic | `shape` | průřez |
| Šířka, Výška, tloušťky podle tvaru | Průřez | `b`, `h`, `tw`, `tf` | průřez |
| Plocha průřezu | Průřez, ke čtení | – | průřez |
| Materiál | Materiál | – | průřez |
| – | **nové:** třída, hmotnost na metr (výpočet) | – | průřez |
| – | **nové, i v datech:** Výchozí zakončení začátku a konce, 2 × 8 dlaždic | `ca`, `cb` | z boku |
| – | **nové, i v datech:** Výchozí prvek krovu, 12 obrázků | `role` | v krovu |
| – | **nové, i v datech:** Popis do výpisu, Třída IFC | – | – |

Výchozí hodnoty platí jen pro nově kreslené trámy; nakreslený se mění v info panelu.

### 2.5 Zábradlí

Pohledy: Pohled `po` · Řez `re` · Na schodech `sch` · 3D `d3`. Sekce: Madlo · Sloupky a kotvení · Výplň · Konce
madla · Vlastnosti.

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Madlo: Profil (6), Šířka, Výška | Madlo; u trubky jedno pole Průměr | `rail` | řez |
| Sloupky: Profil (4), Průřez podél / napříč | Sloupky a kotvení | `post` | řez |
| Rozteč | Sloupky a kotvení, „Rozteč nejvýš“ | `pitch` | pohled |
| Kotvení shora / z boku, délka z boku | dvě dlaždice; délka jen z boku | `anc` | řez |
| Místo na stupni (3) | tři dlaždice | `step` | na schodech |
| Výplň: druh (5) | pět dlaždic | `fill` | pohled |
| Mezera, průřez, spodní mezera | Výplň | `gap`, `fill`, `bot` | pohled |
| Přesah na začátku / konci, Zakončení madla | Konce madla | `ovs`, `ove`, `endk` | pohled |
| – (data mají) | **nové:** Materiál madla, sloupků a výplně | podle dílu | řez, pohled |
| Výška (na kusu) | zůstává na kusu, v náhledu kóta | `hgt` | – |

U mezery je věta „V bytech a kde jsou děti se hlídá mezera nejvýš 80 mm, jinde 120 mm“ (zdroj v oddílu 3).

### 2.6 Schodiště

Pohledy: Řez `re` · Stupeň `st` · Půdorys `pl` · 3D `d3`. Sekce: Konstrukce a díly · Uložení dole a nahoře ·
Stupně · Kresba v půdorysu · Vlastnosti.

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Nosná konstrukce | čtyři dlaždice: deska, schodnice pod stupni, schodnice po stranách, stupně ze zdi | `body` | řez, 3D |
| Skladba z knihovny (6), Přidat díl, Odebrat díl | „Ze vzoru…“, „Přidat díl“, „Smazat“; díly jsou řádky jako vrstvy stěny | klíč dílu | – |
| Díl: Název, Materiál, Na podestách | pod vybraným dílem; název se přepíše v řádku | klíč dílu | – |
| Těleso: Tloušťka, Spodek | tloušťka v řádku, spodek tři dlaždice (rovný, zubatý, plný) | `waist`, `under` | řez |
| Schodnice: Poloha, Strana, Počet pásů, Odsazení, Tloušťka, Výška, Nad hranami, Horní hrana | pod vybraným dílem, stejná pole | `sh`, `body` | řez, 3D |
| Stupnice: Tloušťka, Přesah vpřed, Odsazení od okraje | tloušťka v řádku, zbytek pod dílem | `tread`, `nose` | stupeň |
| Podstupnice: Tloušťka | v řádku | `riser` | stupeň |
| Prut / vřeteno: Poloha, Průměr, Přesah nahoře | pod vybraným dílem (v maketě nenakresleno) | klíč dílu | 3D |
| Zakončení dole / nahoře: Tvar, Pod podlahou, Podle skladby, Délka uložení | Uložení dole a nahoře, 2 × 3 dlaždice; úroveň a „podle skladby“ jedním výběrem | `foot`, `head` | řez |
| Sada pravidel | Stupně › Pravidla | – | stupeň |
| Max. výška, Min. hloubka | Stupně; vedle součet 2 × výška + šířka | `rise`, `go` | stupeň |
| Zobrazit (obě / pod / nad / celé), Rovina řezu | Kresba v půdorysu | `pbelow`, `pabove`, `pcutz` | půdorys |
| Čára řezu (4), Úhel, Výstupní čára | Kresba v půdorysu, čtyři dlaždice a dvě pole | `pcut`, `pang`, `walk` | půdorys |
| Ramena bez skladby: nášlapy, schodnice, podesta, tloušťka desky, materiál | stejné řádky dílů; typ bez skladby se ukáže jako jeden díl Těleso, podesta deska / rám pod ním | `body` | řez |

### 2.7 Vikýř

Pohledy: 3D `d3` · Řez `re` · Pohled `po`. Sekce: Tvar · Stěny · Střecha vikýře · Vlastnosti.

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Tvar (jen Pultový) | tři dlaždice; sedlový a valbový šedě s větou „zatím program neumí“ | – | 3D |
| Typ stěny čela, Typ stěny bočnic | Stěny, dvě karty typu s miniaturou | `front`, `side` | řez, 3D |
| Typ střechy: Jako hlavní / typ | Střecha vikýře: přepínač a karta typu | `roof` | řez |

Šířka, výška čela, poloha a sklon zůstávají na kusu. Klik na miniaturu karty otevře typ stěny nebo střechy.

### 2.8 Úpravy povrchů

Pohledy: Plocha `pl` · Řez `re` · Pohled `po` · 3D `d3`. Sekce: Druh a materiál · Povrch · Zarovnání spárořezu ·
Vlastnosti.

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Druh (8) | osm dlaždic | `face` | řez |
| Materiál | Druh a materiál | `face` | řez |
| Povrch: podle materiálu / z knihovny, pole povrchu, Vlastní kopie | Povrch: přepínač, karta povrchu, dílec, spára a vazba ke čtení, Upravit povrch, Vlastní kopie | `col`, `tw`, `th`, `gap`, `bond` | plocha |
| Zarovnání spárořezu | tři dlaždice: od rohu, dílec na střed, spára na střed | `al` | pohled |
| Výrobce, Výrobek, Používá N místností | Vlastnosti a výpis | – | – |

Úprava dnes nemá tloušťku a v řezu je to jen čára; návrh to nemění a v řezu to říká popisek.

### 2.9 Povrchy

Pohledy: Plocha `pl` · Pohled `po` · 3D `d3`. Sekce: Barva a šrafa · Dílec a spára · Kde se používá.

| Dnes | V návrhu | Klíč | Pohled |
| --- | --- | --- | --- |
| Strom kategorií s hledáním, + Nový | seznam vlevo, kategorie se rozbalí na místě | – | – |
| Barva, Odstín NCS / RAL, Šrafa | Barva a šrafa | `col`, `ncs` | 3D, plocha |
| Šířka, Výška dílce, Spára, Barva spáry, Vazba, Natočení | Dílec a spára; vazba tři dlaždice | `tw`, `th`, `gap`, `jcol`, `bond`, `rot` | plocha |
| Rozteč čar a barva čar; u kazet Rastr, Šířka a barva profilu | stejná sekce, pole podle šrafy (v maketě nenakresleno) | `tw`, `gap`, `jcol` | plocha |
| Používá: materiály, úpravy, plochy | Kde se používá a „Ukázat kde“ v pruhu | – | – |
| Náhrada, Smazat, Vrátit podobu | nabídka ⋯ | – | – |

### 2.10 Materiály a Popisky

Obsah se nenavrhuje znovu, jen se vešel do kostry. **Materiály:** pohledy V řezu a Ve skladbě; sekce Kresba v
řezu, Tepelně technické vlastnosti (λ, ρ, c, μ), Kde se používá; Načíst z knihovny je v „Nový ▾“. **Popisky:**
čtyři sekce a dva pohledy podle [schválené makety](maketa-editor-popisek.md).

## 3. Průzkum: jak to mají jinde

Čteno ve veřejných nápovědách; princip, ne kopie grafiky. „(souhrn)“ = známe jen z výsledku hledání, stránku
jsme neotevřeli.

**Programy.**

- Archicad skladby: řádky vrstva – čára – vrstva, šipka v náhledu ukazuje vybranou, pořadí tažením, první řádek
  je venku nebo nahoře, typ vrstvy Core / Finish / Other
  ([Composites](https://help.graphisoft.com/AC/27/INT/_AC27_Help/025_Attributes/025_Attributes-28.htm)).
  Odtud pořadí vně → uvnitř a propojení řádku s řezem.
- Archicad otočí vrstvy do ostění po jednotlivých vrstvách
  ([Wall Closure](https://help.graphisoft.com/AC/26/INT/_AC26_Help/150-1_DoorWindowCustomSettings/150-1_DoorWindowCustomSettings-19.htm));
  Revit má jednu volbu pro otvory a jednu pro konce
  ([Edit Assembly](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Model/files/GUID-B6EEDFEF-641E-409A-8C42-AB5A66BDC554.htm)).
  Převzata jednodušší volba Revitu.
- Revit: spádová je jen jedna vrstva, spodek zůstane vodorovný
  ([Variable](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Model/files/GUID-48EB9CC8-BF75-435E-AC99-D34726490AFF.htm)).
- Schodiště Archicadu: čtyři konstrukce, obklad stupnice a podstupnice zvlášť
  ([konstrukce](https://help.graphisoft.com/AC/29/INT/_AC29_Help/040_ElementsVB/040_ElementsVB-191.htm),
  [obklad](https://help.graphisoft.com/AC/29/CZE/_AC29_Help/040_ElementsVB/040_ElementsVB-190.htm)).
- Zábradlí Archicadu: klik ve schématu vybere díl i řádek
  ([Pattern Editor](https://help.graphisoft.com/AC/28/INT/_AC28_Help/040_ElementsVB/040_ElementsVB-214.htm)).
- Revit typ vikýře nemá, skládá ho ze stěn a střechy
  ([Dormer, souhrn](https://help.autodesk.com/cloudhelp/2025/ENU/RevitLT-ArchDes/files/GUID-E715D7B4-5C53-4DD9-8F03-FB35981A797E.htm)).

**Stavební praxe.**

- Sokl: tenčí XPS, okapnička, u terénu asi 300 mm
  ([Rockwool](https://www.rockwool.com/syssiteassets/rw-cz/dokumenty/cad-detaily/rw-detaily-kontaktni-fasady-etics.pdf)).
- Podlaha na stropě: laminát, podložka, mazanina 50, deska topení 50, kročejová izolace 30
  ([DEK](https://deksoft.eu/redirect/pdf/9067)).
- Šikmá střecha: latě a kontralatě 40 × 60, vodorovné podbití okapu, čelní prkno, žlab
  ([Rockwool](https://www.rockwool.com/syssiteassets/rw-cz/dokumenty/cad-detaily/rw-detaily-sikme-strechy.pdf));
  štít do asi 300 mm nesou latě, do asi 700 mm žebřík
  ([České stavby](https://www.ceskestavby.cz/clanky/jak-resit-stitovy-presah-strechy-pomoci-vazniku-26717.html)).
- Plochá střecha: spád nejméně 1°
  ([Isover](https://www.isover.cz/dokumenty/katalogy-prospekty/isover-spadovani-plochych-strech-prospekt.pdf)),
  vytažení hydroizolace nejméně 150 mm
  ([DEK](https://dokumenty.atelier-dek.cz/mn-dek-0002_dekplan-stresni-folie.pdf)), atika 100–300 mm nad
  souvrství, koruna nejméně 3° ke střeše ([iMateriály](https://imaterialy.cz/rubriky/poruchy/poruchy-a-sanace-atik_102234.html/)).
- Schody: 2 × výška + šířka = 630, výška 150–180, podchodná výška 2 100
  ([VUT](https://www.fce.vutbr.cz/PST/bstud/BH02_2015/S10_navrh_schodiste.pdf)).
- Zábradlí: 900 mm do hloubky 3 m, 1 000 běžně, 1 100 nad 12 m, 1 200 nad 30 m
  ([iMateriály 2025](https://imaterialy.cz/rubriky/stavebni-technika/ochranna-zabradli-zmeny-normy-csn-74-3305-v-2025/)).
  Mezera 120, v bytech a kde jsou děti 80 mm
  ([starší článek](https://imaterialy.cz/rubriky/legislativa/ochranna-zabradli-pruvodce-pozadavky-norem_46614-html/),
  vyšel před změnou normy v květnu 2024 – **před naprogramováním ověřit v normě**).
- Vikýř: pod 12° plechová krytina
  ([Bramac](https://www.bmigroup.com/cz/bmi-bramac/o-znacce-bmi-bramac/poradna/stresni-vikyre/)).

**Nedoloženo** (v maketě jsou to vzorová čísla): přesah stupnice 30 mm, rozteč sloupků 1 200 mm, délka kotvení
z boku 150 mm, tloušťky ocelových schodnic, nejmenší tloušťka klínů u vpusti (v jednom souhrnu 20 a 30 mm),
omítka 10 mm, podbití šikmo po krokvích, vazba obkladu, vnitřní sokl. Požadované hodnoty U (stěna nejvýš 0,30,
doporučeno 0,25) nejsou dohledané ve zdroji, před naprogramováním ověřit v ČSN 73 0540-2.

## 4. Odchylky od kostry a pravidla navíc

1. **Řádek vrstvy** je číslo, materiál a tloušťka přes celou šířku, ne popisek a pole; vrstev je mnoho a popisek
   by se jen opakoval. Podrobnosti se rozbalí jen pod vybranou vrstvou. Stejně díly schodiště.
2. **Čtyři pohledy** jsou i jiné než pohled, půdorys, řez a 3D: celá výška stěny, okap a štít, trám v krovu,
   zábradlí na schodech. Jinde by pole nebylo vidět.
3. **Pořadí vrstev stěny vně → uvnitř.** Dnes je seznam od vnitřní strany; nově odpovídá řezu zleva doprava a
   Archicadu. Data se nemění, jen výpis.
4. **Stěna nemá sekci Kresba**, kterou naznačil list „Táž kostra“. Šrafy a barvy jsou u materiálu, je tu jen odkaz.
5. **Vikýř skládá hotové typy**, vlastní míry v typu nemá.
6. **Povrchy** mají místo skupin rozbalovací kategorie, nemají značku a v pruhu „Ukázat kde“ místo Vybrat kusy.
7. **Úpravy povrchů a povrchy** jsou v náhledu ve skutečných barvách.

## 5. Míry pro programátora

Okno, sloupce, čáry a barvy podle [oddílu 8 makety oken](maketa-editor-typu.md). Navíc:

| Věc | Hodnota |
| --- | --- |
| Řádek vrstvy / dílu | 35 px; číslo 18 px, vzorek 19 px, tloušťka 92 px |
| Podrobnosti vybrané vrstvy | odsazení 24 px, svislá čára 2 px `--accent` |
| Výplň vrstvy v řezu | jádro 17 %, ostatní 6 % `--accent` do `--paper`; šrafa 0,8 px |
| Kóty vrstev tenčích než 21 px | text vedle kóty; výška se střídá jen u sousedních tenkých vrstev |
| Skladba ve 3D | vrstvy odstupňované, čísla v kroužcích, popis vlevo dole |
| Zvětšený detail (sokl, madlo, spára) | kruh s vodicí čárou; průměr spáry 148 px, na 1920 px 220 px |
| Dlaždice | čtyři v řadě, u tvaru průřezu a výplně pět, u voleb se třemi možnostmi tři |

Kresba řezu, okapu, štítu, stupně a půdorysu ramene má v programu vycházet ze stejných generátorů jako výkres,
jen s barvami náhledu; maketa si je kreslí sama.

## 6. Návrh pořadí programování

1. **Společný seznam vrstev + stěna** (sekce Skladba, Referenční čára, Vlastnosti) – bez změny dat.
2. **Deska, plochá střecha a střecha** nad stejným seznamem, včetně čelního prkna a žlabu – bez změny dat.
3. **Trám a zábradlí** – výchozí zakončení a prvek trámu mění data.
4. **Povrchy a úpravy povrchů**, pak zasazení Materiálů a Popisek.
5. **Schodiště**, nejvíc polí; **vikýř**, nejmenší.
6. **Výškové pásy a zakončení vrstev stěny** – největší zásah do kresby stěn a výkazů, samostatná funkce.

Tepelná technika (výpočet U) potřebuje jen vlastnosti materiálů, které už v datech jsou; jde přidat kdykoli.

## 7. Co je potřeba potvrdit

1. **Stěna: varianta A** (seznam vrstev vpravo), nebo B (vrstvy přímo v obrázku).
2. **Pořadí vrstev stěny vně → uvnitř** místo dnešního od vnitřní strany.
3. **Výškové pásy a zakončení vrstev** (nové v rozhraní, zakončení i v datech) programovat, a to až jako poslední
   krok.

Ostatní body oddílu 4 beru jako přijaté, pokud k nim nepřijde připomínka.

## 8. Zdroj a kontrola makety

Zdroj je mimo repozitář ve složce poznámek sessions `editor-typu-ostatni-maketa/`, návod
v `editor-typu-ostatni-maketa-predani.md` vedle ní, plný průzkum v `pruzkum.md` uvnitř.

Zkontrolováno: všechny obrazovky ve světlém i tmavém motivu na snímcích, bez přetečení textu; živé najetí na
všech viditelných polích otevřených sekcí. Nezkontrolováno: plátno přímo v prohlížeči (místní náhledy jsou ze
stejných souborů) a statika či výrobní správnost detailů – kresby jsou schémata pro rozhraní.
